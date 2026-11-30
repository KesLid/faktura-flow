from datetime import date
from decimal import Decimal
from io import BytesIO
from pypdf import PdfWriter

from app.services.pdf_parser import parse_invoice_pdf, parse_invoice_text


def test_parse_polish_invoice_text_extracts_all_fields():
    sample_text = """
    Faktura VAT nr FV/2026/11/0777
    Sprzedawca: CloudScale Polska Sp. z o.o.
    NIP: 5252784119
    Data wystawienia: 15.11.2026
    Termin płatności: 29.11.2026
    Usługa: Serwer VPS produkcyjny Docker
    Razem netto: 1 200,00 PLN
    VAT 23%: 276,00 PLN
    Razem brutto: 1 476,00 PLN
    """
    result = parse_invoice_text(sample_text, filename="test.pdf")

    assert result.invoice_number == "FV/2026/11/0777"
    assert result.vendor_name == "CloudScale Polska Sp. z o.o."
    assert result.vendor_nip == "525-278-41-19"
    assert result.issue_date == date(2026, 11, 15)
    assert result.due_date == date(2026, 11, 29)
    assert result.net_amount == Decimal("1200.00")
    assert result.vat_amount == Decimal("276.00")
    assert result.gross_amount == Decimal("1476.00")
    assert result.category == "Hosting i IT"
    assert result.extraction_confidence >= 0.9


def test_parse_invoice_reconciles_net_from_gross():
    text = """
    Nr faktury: FA/2026/10/99
    Sprzedawca: Biuro Rachunkowe Pro
    NIP: 781-194-22-05
    Do zapłaty: 1 230,00 PLN
    VAT 23%
    """
    result = parse_invoice_text(text)

    assert result.gross_amount == Decimal("1230.00")
    assert result.net_amount == Decimal("1000.00")
    assert result.vat_amount == Decimal("230.00")
    assert result.category == "Księgowość"


def test_parse_empty_pdf_falls_back_gracefully():
    writer = PdfWriter()
    writer.add_blank_page(width=595, height=842)
    buf = BytesIO()
    writer.write(buf)

    result = parse_invoice_pdf(buf.getvalue(), filename="FV_2026_11_blank.pdf")
    assert result.invoice_number == "FV_2026_11_BLANK"
    assert result.gross_amount == Decimal("0.00")
    assert result.extraction_confidence < 0.6
