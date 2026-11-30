import csv
from io import BytesIO, StringIO
import httpx
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill

from app.models import Contractor, Inquiry, Invoice


STATUS_LABELS = {
    "pending_review": "Do weryfikacji",
    "approved": "Zatwierdzona",
    "paid": "Opłacona",
    "overdue": "Po terminie",
}

STAGE_LABELS = {
    "new": "Nowe",
    "quoting": "Wycena",
    "offer_sent": "Wysłano ofertę",
    "won": "Wygrane",
    "lost": "Utracone",
}


def build_invoices_csv(invoices: list[Invoice]) -> bytes:
    buf = StringIO()
    writer = csv.writer(buf, delimiter=";")
    writer.writerow(
        [
            "Numer faktury",
            "Sprzedawca",
            "NIP",
            "Data wystawienia",
            "Termin płatności",
            "Netto",
            "Stawka VAT (%)",
            "VAT",
            "Brutto",
            "Waluta",
            "Kategoria",
            "Status",
            "Źródło",
            "Plik PDF",
        ]
    )
    for inv in invoices:
        writer.writerow(
            [
                inv.invoice_number,
                inv.vendor_name,
                inv.vendor_nip or "",
                inv.issue_date.isoformat(),
                inv.due_date.isoformat(),
                f"{inv.net_amount:.2f}".replace(".", ","),
                inv.vat_rate,
                f"{inv.vat_amount:.2f}".replace(".", ","),
                f"{inv.gross_amount:.2f}".replace(".", ","),
                inv.currency,
                inv.category,
                STATUS_LABELS.get(inv.status, inv.status),
                inv.source,
                inv.file_name or "",
            ]
        )
    # UTF-8 BOM ensures Polish characters open properly in Microsoft Excel
    return ("\ufeff" + buf.getvalue()).encode("utf-8")


def build_excel_workbook(
    invoices: list[Invoice],
    inquiries: list[Inquiry],
    contractors: list[Contractor],
) -> bytes:
    wb = Workbook()

    header_fill = PatternFill(start_color="0F6259", end_color="0F6259", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=11)

    # Sheet 1: Faktury
    ws_inv = wb.active
    ws_inv.title = "Faktury"
    inv_headers = [
        "Numer faktury",
        "Sprzedawca",
        "NIP",
        "Data wystawienia",
        "Termin płatności",
        "Netto (PLN)",
        "VAT (%)",
        "VAT (PLN)",
        "Brutto (PLN)",
        "Kategoria",
        "Status",
        "Źródło",
    ]
    ws_inv.append(inv_headers)
    for cell in ws_inv[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center")

    for inv in invoices:
        ws_inv.append(
            [
                inv.invoice_number,
                inv.vendor_name,
                inv.vendor_nip or "",
                inv.issue_date.isoformat(),
                inv.due_date.isoformat(),
                float(inv.net_amount),
                inv.vat_rate,
                float(inv.vat_amount),
                float(inv.gross_amount),
                inv.category,
                STATUS_LABELS.get(inv.status, inv.status),
                inv.source,
            ]
        )
        row_idx = ws_inv.max_row
        for col in (6, 8, 9):
            ws_inv.cell(row=row_idx, column=col).number_format = "#,##0.00"

    # Sheet 2: Zapytania CRM
    ws_inq = wb.create_sheet("Zapytania CRM")
    inq_headers = [
        "Tytuł zapytania",
        "Klient",
        "E-mail",
        "Telefon",
        "Etap",
        "Szacowana wartość (PLN)",
        "Termin",
        "Źródło",
        "Notatki",
    ]
    ws_inq.append(inq_headers)
    for cell in ws_inq[1]:
        cell.fill = header_fill
        cell.font = header_font

    for inq in inquiries:
        ws_inq.append(
            [
                inq.title,
                inq.client_name,
                inq.client_email or "",
                inq.client_phone or "",
                STAGE_LABELS.get(inq.stage, inq.stage),
                float(inq.estimated_value),
                inq.deadline.isoformat() if inq.deadline else "",
                inq.source,
                inq.notes or "",
            ]
        )
        ws_inq.cell(row=ws_inq.max_row, column=6).number_format = "#,##0.00"

    # Sheet 3: Kontrahenci
    ws_con = wb.create_sheet("Kontrahenci")
    con_headers = ["Nazwa firmy", "NIP", "E-mail", "Telefon", "Typ", "Adres", "Notatki"]
    ws_con.append(con_headers)
    for cell in ws_con[1]:
        cell.fill = header_fill
        cell.font = header_font

    for con in contractors:
        ws_con.append(
            [
                con.name,
                con.nip or "",
                con.email or "",
                con.phone or "",
                con.contractor_type,
                con.address or "",
                con.notes or "",
            ]
        )

    for sheet in (ws_inv, ws_inq, ws_con):
        for col in sheet.columns:
            max_len = max(len(str(c.value or "")) for c in col)
            sheet.column_dimensions[col[0].column_letter].width = min(max(max_len + 3, 12), 42)

    output = BytesIO()
    wb.save(output)
    return output.getvalue()


def push_to_sheets_webhook(webhook_url: str, invoices: list[Invoice]) -> tuple[bool, str]:
    payload = {
        "rows": [
            {
                "invoice_number": inv.invoice_number,
                "vendor_name": inv.vendor_name,
                "vendor_nip": inv.vendor_nip,
                "issue_date": inv.issue_date.isoformat(),
                "due_date": inv.due_date.isoformat(),
                "net_amount": float(inv.net_amount),
                "vat_amount": float(inv.vat_amount),
                "gross_amount": float(inv.gross_amount),
                "category": inv.category,
                "status": inv.status,
            }
            for inv in invoices
        ]
    }
    try:
        with httpx.Client(timeout=10.0) as client:
            resp = client.post(webhook_url, json=payload)
            resp.raise_for_status()
        return True, f"Wysłano {len(invoices)} wierszy do zewnętrznego arkusza."
    except Exception as exc:
        return False, f"Błąd wysyłki do webhooka arkusza: {exc}"
