from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from io import BytesIO
import re
from pypdf import PdfReader


@dataclass
class ExtractedInvoiceData:
    invoice_number: str
    vendor_name: str
    vendor_nip: str | None
    issue_date: date
    due_date: date
    net_amount: Decimal
    vat_rate: int
    vat_amount: Decimal
    gross_amount: Decimal
    currency: str
    category: str
    extraction_confidence: float
    raw_excerpt: str


def _parse_decimal(raw: str) -> Decimal | None:
    cleaned = raw.replace("\xa0", " ").replace(" ", "").replace(",", ".")
    cleaned = re.sub(r"[^0-9.]", "", cleaned)
    if not cleaned:
        return None
    try:
        return Decimal(cleaned).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    except InvalidOperation:
        return None


def _parse_date(raw: str) -> date | None:
    raw = raw.strip()
    iso_match = re.search(r"(\d{4})[-./](\d{2})[-./](\d{2})", raw)
    if iso_match:
        y, m, d = map(int, iso_match.groups())
        try:
            return date(y, m, d)
        except ValueError:
            return None

    pl_match = re.search(r"(\d{2})[-./](\d{2})[-./](\d{4})", raw)
    if pl_match:
        d, m, y = map(int, pl_match.groups())
        try:
            return date(y, m, d)
        except ValueError:
            return None
    return None


def _format_nip(digits: str) -> str:
    only_digits = re.sub(r"\D", "", digits)
    if len(only_digits) == 10:
        return f"{only_digits[:3]}-{only_digits[3:6]}-{only_digits[6:8]}-{only_digits[8:]}"
    return digits.strip()


def _infer_category(text: str) -> str:
    lower = text.lower()
    mapping = [
        ("Hosting i IT", ["serwer", "hosting", "cloud", "vps", "domena", "licencj", "software", "saas", "ovh", "hetzner"]),
        ("Księgowość", ["księgow", "rachunkow", "doradztw", "biuro rachunk", "podatk"]),
        ("Biuro i media", ["energia", "prąd", "internet", "czynsz", "najem", "biur", "telekom", "orange", "play"]),
        ("Transport i paliwo", ["paliw", "orlen", "kurier", "dpd", "inpost", "transport", "spedycj"]),
        ("Marketing", ["reklam", "ads", "marketing", "seo", "kampani", "druk", "grafik"]),
    ]
    for category, keywords in mapping:
        if any(k in lower for k in keywords):
            return category
    return "Usługi obce"


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    try:
        reader = PdfReader(BytesIO(pdf_bytes))
        pages = [page.extract_text() or "" for page in reader.pages]
        return "\n".join(pages).strip()
    except Exception:
        # Fallback: attempt UTF-8 / Latin-1 text extraction if a simplified text PDF is provided
        try:
            return pdf_bytes.decode("utf-8", errors="ignore")
        except Exception:
            return ""


def parse_invoice_text(text: str, filename: str = "faktura.pdf") -> ExtractedInvoiceData:
    today = date.today()
    matched_fields = 0

    # 1. Invoice number
    inv_match = re.search(
        r"(?:Faktura(?:\s+VAT)?\s*(?:nr|numer)?|Nr\s+faktury|Invoice\s*(?:No\.?|#))[:\s#]*([A-Z0-9][A-Z0-9/\-_]{2,30})",
        text,
        re.IGNORECASE,
    )
    if inv_match:
        invoice_number = inv_match.group(1).strip()
        matched_fields += 1
    else:
        stem = re.sub(r"\.pdf$", "", filename, flags=re.IGNORECASE)
        invoice_number = stem.upper()[:32] if stem else f"FV/{today.year}/{today.month:02d}/001"

    # 2. NIP
    nip_match = re.search(r"NIP[:\s]*(?:PL)?\s*([\d][\d\-\s]{8,14}\d)", text, re.IGNORECASE)
    vendor_nip: str | None = None
    if nip_match:
        formatted = _format_nip(nip_match.group(1))
        if len(re.sub(r"\D", "", formatted)) == 10:
            vendor_nip = formatted
            matched_fields += 1

    # 3. Vendor name
    vendor_match = re.search(
        r"(?:Sprzedawca|Wystawca|Dostawca)[:\s]*\n?\s*([^\n]{3,120})",
        text,
        re.IGNORECASE,
    )
    if vendor_match:
        vendor_name = vendor_match.group(1).strip(" :-")
        matched_fields += 1
    else:
        clean_stem = re.sub(r"[_\-]+", " ", re.sub(r"\.pdf$", "", filename, flags=re.IGNORECASE)).strip()
        vendor_name = clean_stem.title() if clean_stem else "Kontrahent (do uzupełnienia)"

    # 4. Dates
    issue_match = re.search(
        r"(?:Data\s+wystawienia|Wystawiono|Issue\s+date)[:\s]*([0-9./-]{8,10})",
        text,
        re.IGNORECASE,
    )
    due_match = re.search(
        r"(?:Termin\s+p[łl]atno[śs]ci|P[łl]atno[śs][ćc]\s+do|Due\s+date)[:\s]*([0-9./-]{8,10})",
        text,
        re.IGNORECASE,
    )
    issue_date = _parse_date(issue_match.group(1)) if issue_match else None
    if issue_date:
        matched_fields += 1
    else:
        issue_date = today

    due_date = _parse_date(due_match.group(1)) if due_match else None
    if due_date:
        matched_fields += 1
    else:
        due_date = issue_date + timedelta(days=14)

    # 5. Amounts (netto / VAT / brutto)
    amount_pat = r"([0-9]{1,3}(?:[\s\u00a0][0-9]{3})*(?:[.,][0-9]{2})|[0-9]+(?:[.,][0-9]{2}))"
    net_match = re.search(rf"(?:Razem\s+netto|Warto[śs][ćc]\s+netto|Netto)[:\s]*{amount_pat}", text, re.IGNORECASE)
    vat_match = re.search(rf"(?:Kwota\s+VAT|Razem\s+VAT|VAT(?:\s+23%|\s+8%|\s+5%)?)[:\s]*{amount_pat}", text, re.IGNORECASE)
    gross_match = re.search(
        rf"(?:Razem\s+brutto|Do\s+zap[łl]aty|Warto[śs][ćc]\s+brutto|Brutto|Total)[:\s]*{amount_pat}",
        text,
        re.IGNORECASE,
    )

    net_amount = _parse_decimal(net_match.group(1)) if net_match else None
    vat_amount = _parse_decimal(vat_match.group(1)) if vat_match else None
    gross_amount = _parse_decimal(gross_match.group(1)) if gross_match else None

    vat_rate = 23
    rate_match = re.search(r"VAT\s*(\d{1,2})\s*%", text, re.IGNORECASE)
    if rate_match:
        parsed_rate = int(rate_match.group(1))
        if parsed_rate in (0, 5, 8, 23):
            vat_rate = parsed_rate

    if net_amount is not None:
        matched_fields += 1
    if gross_amount is not None:
        matched_fields += 1

    # Reconcile missing monetary fields
    rate_factor = Decimal(vat_rate) / Decimal(100)
    if gross_amount is not None and net_amount is None:
        net_amount = (gross_amount / (Decimal(1) + rate_factor)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        vat_amount = (gross_amount - net_amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    elif net_amount is not None and gross_amount is None:
        if vat_amount is None:
            vat_amount = (net_amount * rate_factor).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        gross_amount = (net_amount + vat_amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    elif net_amount is not None and gross_amount is not None and vat_amount is None:
        vat_amount = max(Decimal("0.00"), (gross_amount - net_amount).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
    elif net_amount is None and gross_amount is None:
        net_amount = Decimal("0.00")
        vat_amount = Decimal("0.00")
        gross_amount = Decimal("0.00")

    currency = "EUR" if re.search(r"\bEUR\b|€", text) else "PLN"
    category = _infer_category(f"{vendor_name} {text}")

    confidence = round(min(0.99, 0.45 + matched_fields * 0.08), 2)
    excerpt = re.sub(r"\s+", " ", text).strip()[:320]

    return ExtractedInvoiceData(
        invoice_number=invoice_number,
        vendor_name=vendor_name,
        vendor_nip=vendor_nip,
        issue_date=issue_date,
        due_date=due_date,
        net_amount=net_amount,
        vat_rate=vat_rate,
        vat_amount=vat_amount,
        gross_amount=gross_amount,
        currency=currency,
        category=category,
        extraction_confidence=confidence,
        raw_excerpt=excerpt or "Brak warstwy tekstowej w PDF — wymagana weryfikacja ręczna.",
    )


def parse_invoice_pdf(pdf_bytes: bytes, filename: str = "faktura.pdf") -> ExtractedInvoiceData:
    text = extract_text_from_pdf(pdf_bytes)
    return parse_invoice_text(text, filename=filename)
