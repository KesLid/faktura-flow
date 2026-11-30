from io import BytesIO
from openpyxl import load_workbook


def _minimal_pdf_with_text(text: str) -> bytes:
    """Create a minimal valid single-page PDF containing plain ASCII text."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    lines = escaped.splitlines()
    stream_lines = ["BT", "/F1 12 Tf", "40 780 Td"]
    for idx, line in enumerate(lines):
        if idx > 0:
            stream_lines.append("0 -16 Td")
        stream_lines.append(f"({line}) Tj")
    stream_lines.append("ET")
    stream = "\n".join(stream_lines).encode("latin-1")

    objects = [
        b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
        b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
        b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n",
        b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
        f"5 0 obj << /Length {len(stream)} >> stream\n".encode("latin-1") + stream + b"\nendstream endobj\n",
    ]
    header = b"%PDF-1.4\n"
    offsets = []
    body = bytearray(header)
    for obj in objects:
        offsets.append(len(body))
        body.extend(obj)
    xref_pos = len(body)
    body.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets:
        body.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    body.extend(
        f"trailer << /Size {len(objects) + 1} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF".encode("latin-1")
    )
    return bytes(body)


def test_upload_pdf_parses_creates_invoice_and_links_contractor(client):
    pdf_bytes = _minimal_pdf_with_text(
        "Faktura VAT nr FV/2026/11/9001\n"
        "Sprzedawca: Nordic Tech Sp. z o.o.\n"
        "NIP: 521-389-12-44\n"
        "Data wystawienia: 2026-11-20\n"
        "Termin platnosci: 2026-12-04\n"
        "Razem netto: 2000.00 PLN\n"
        "VAT 23%: 460.00 PLN\n"
        "Razem brutto: 2460.00 PLN"
    )

    response = client.post(
        "/api/invoices/upload-pdf",
        files={"file": ("FV_9001.pdf", pdf_bytes, "application/pdf")},
    )
    assert response.status_code == 201
    data = response.json()
    assert data["invoice_number"] == "FV/2026/11/9001"
    assert data["vendor_nip"] == "521-389-12-44"
    assert float(data["gross_amount"]) == 2460.00
    assert data["status"] == "pending_review"
    assert data["contractor_id"] is not None

    # Approve invoice
    patch_res = client.patch(f"/api/invoices/{data['id']}", json={"status": "approved"})
    assert patch_res.status_code == 200
    assert patch_res.json()["status"] == "approved"


def test_sync_email_and_export_excel_and_csv(client):
    sync_res = client.post("/api/invoices/sync-email")
    assert sync_res.status_code == 200
    payload = sync_res.json()
    assert payload["mode"] == "demo_inbox"
    assert payload["imported_count"] == 1

    xlsx_res = client.get("/api/automation/export/xlsx")
    assert xlsx_res.status_code == 200
    wb = load_workbook(BytesIO(xlsx_res.content))
    assert set(wb.sheetnames) == {"Faktury", "Zapytania CRM", "Kontrahenci"}
    assert wb["Faktury"].max_row >= 2

    csv_res = client.get("/api/automation/export/csv")
    assert csv_res.status_code == 200
    assert "Numer faktury" in csv_res.content.decode("utf-8-sig")
