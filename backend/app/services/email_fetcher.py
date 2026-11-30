from datetime import date, timedelta
from decimal import Decimal
import email
from email.header import decode_header
import imaplib
from sqlalchemy.orm import Session

from app.config import Settings
from app.models import Contractor, Invoice, SyncLog
from app.services.pdf_parser import parse_invoice_pdf


DEMO_INBOX_MESSAGES = [
    {
        "sender": "faktury@cloudscale.pl",
        "filename": "FV_2026_11_8841_CloudScale.pdf",
        "text": (
            "Faktura VAT nr FV/2026/11/8841\n"
            "Sprzedawca: CloudScale Polska Sp. z o.o.\n"
            "NIP: 525-278-41-19\n"
            "Data wystawienia: 2026-11-28\n"
            "Termin płatności: 2026-12-12\n"
            "Pozycja: Serwer VPS produkcyjny + kopie zapasowe Docker\n"
            "Razem netto: 680,00 PLN\n"
            "VAT 23%: 156,40 PLN\n"
            "Razem brutto: 836,40 PLN"
        ),
    },
    {
        "sender": "rozliczenia@biuro-balans.pl",
        "filename": "FV_2026_11_309_BiuroBalans.pdf",
        "text": (
            "Faktura VAT nr FV/2026/11/309\n"
            "Sprzedawca: Biuro Rachunkowe Balans S.C.\n"
            "NIP: 781-194-22-05\n"
            "Data wystawienia: 2026-11-29\n"
            "Termin płatności: 2026-12-10\n"
            "Pozycja: Obsługa księgowa i kadrowo-płacowa za listopad\n"
            "Razem netto: 1 450,00 PLN\n"
            "VAT 23%: 333,50 PLN\n"
            "Razem brutto: 1 783,50 PLN"
        ),
    },
    {
        "sender": "billing@szybkikurier.pl",
        "filename": "FA_11_2026_5512_SzybkiKurier.pdf",
        "text": (
            "Faktura VAT nr FA/11/2026/5512\n"
            "Sprzedawca: SzybkiKurier Logistyka Sp. z o.o.\n"
            "NIP: 676-251-88-30\n"
            "Data wystawienia: 2026-11-30\n"
            "Termin płatności: 2026-12-14\n"
            "Pozycja: Usługi kurierskie i transport przesyłek firmowych\n"
            "Razem netto: 420,00 PLN\n"
            "VAT 23%: 96,60 PLN\n"
            "Razem brutto: 516,60 PLN"
        ),
    },
]


def _decode_mime_header(value: str | None) -> str:
    if not value:
        return ""
    parts = decode_header(value)
    decoded = []
    for chunk, charset in parts:
        if isinstance(chunk, bytes):
            decoded.append(chunk.decode(charset or "utf-8", errors="ignore"))
        else:
            decoded.append(chunk)
    return "".join(decoded)


def upsert_contractor_from_invoice(
    db: Session,
    vendor_name: str,
    vendor_nip: str | None,
    email_addr: str | None = None,
) -> Contractor:
    contractor = None
    if vendor_nip:
        contractor = db.query(Contractor).filter(Contractor.nip == vendor_nip).first()
    if contractor is None:
        contractor = db.query(Contractor).filter(Contractor.name == vendor_name).first()
    if contractor is None:
        contractor = Contractor(
            name=vendor_name,
            nip=vendor_nip,
            email=email_addr,
            contractor_type="vendor",
            notes="Utworzono automatycznie przy imporcie faktury PDF.",
        )
        db.add(contractor)
        db.flush()
    return contractor


def _fetch_real_imap(db: Session, settings: Settings) -> tuple[list[Invoice], str]:
    imported: list[Invoice] = []
    mail = imaplib.IMAP4_SSL(settings.imap_host, settings.imap_port)
    try:
        mail.login(settings.imap_username, settings.imap_password)
        mail.select(settings.imap_folder)
        status, messages = mail.search(None, "UNSEEN")
        if status != "OK" or not messages or not messages[0]:
            return [], "Brak nowych nieprzeczytanych wiadomości z fakturami PDF."

        for msg_id in messages[0].split()[:15]:
            res, msg_data = mail.fetch(msg_id, "(RFC822)")
            if res != "OK" or not msg_data:
                continue
            raw_email = msg_data[0][1]
            if not isinstance(raw_email, bytes):
                continue
            msg = email.message_from_bytes(raw_email)
            subject = _decode_mime_header(msg.get("Subject"))
            sender = _decode_mime_header(msg.get("From"))

            if settings.imap_subject_filter and settings.imap_subject_filter.lower() not in subject.lower():
                continue

            for part in msg.walk():
                filename = _decode_mime_header(part.get_filename())
                if not filename or not filename.lower().endswith(".pdf"):
                    continue
                payload = part.get_payload(decode=True)
                if not payload:
                    continue

                extracted = parse_invoice_pdf(payload, filename=filename)
                exists = (
                    db.query(Invoice)
                    .filter(Invoice.invoice_number == extracted.invoice_number)
                    .first()
                )
                if exists:
                    continue

                contractor = upsert_contractor_from_invoice(
                    db, extracted.vendor_name, extracted.vendor_nip, sender
                )
                inv = Invoice(
                    invoice_number=extracted.invoice_number,
                    vendor_name=extracted.vendor_name,
                    vendor_nip=extracted.vendor_nip,
                    issue_date=extracted.issue_date,
                    due_date=extracted.due_date,
                    net_amount=extracted.net_amount,
                    vat_rate=extracted.vat_rate,
                    vat_amount=extracted.vat_amount,
                    gross_amount=extracted.gross_amount,
                    currency=extracted.currency,
                    category=extracted.category,
                    status="pending_review",
                    source="email",
                    source_email=sender[:200],
                    file_name=filename[:255],
                    extraction_confidence=extracted.extraction_confidence,
                    raw_excerpt=extracted.raw_excerpt,
                    contractor_id=contractor.id,
                )
                db.add(inv)
                imported.append(inv)
    finally:
        try:
            mail.logout()
        except Exception:
            pass

    db.commit()
    for inv in imported:
        db.refresh(inv)
    return imported, f"Pobrano {len(imported)} nowych faktur PDF ze skrzynki {settings.imap_host}."


def _fetch_demo_inbox(db: Session) -> tuple[list[Invoice], str]:
    from app.services.pdf_parser import parse_invoice_text

    imported: list[Invoice] = []
    for sample in DEMO_INBOX_MESSAGES:
        extracted = parse_invoice_text(sample["text"], filename=sample["filename"])
        exists = db.query(Invoice).filter(Invoice.invoice_number == extracted.invoice_number).first()
        if exists:
            continue
        contractor = upsert_contractor_from_invoice(
            db, extracted.vendor_name, extracted.vendor_nip, sample["sender"]
        )
        inv = Invoice(
            invoice_number=extracted.invoice_number,
            vendor_name=extracted.vendor_name,
            vendor_nip=extracted.vendor_nip,
            issue_date=extracted.issue_date,
            due_date=extracted.due_date,
            net_amount=extracted.net_amount,
            vat_rate=extracted.vat_rate,
            vat_amount=extracted.vat_amount,
            gross_amount=extracted.gross_amount,
            currency=extracted.currency,
            category=extracted.category,
            status="pending_review",
            source="email",
            source_email=sample["sender"],
            file_name=sample["filename"],
            extraction_confidence=extracted.extraction_confidence,
            raw_excerpt=extracted.raw_excerpt,
            contractor_id=contractor.id,
        )
        db.add(inv)
        imported.append(inv)
        break  # Import one incoming email invoice per click in demo mode so users can test repeatedly

    if not imported:
        # Generate a fresh realistic invoice when all built-in samples are already imported
        today = date.today()
        seq = db.query(Invoice).count() + 101
        inv_no = f"FV/{today.year}/{today.month:02d}/{seq:04d}"
        net = Decimal("540.00")
        vat = Decimal("124.20")
        gross = Decimal("664.20")
        contractor = upsert_contractor_from_invoice(
            db, "NetCom Fiber Biznes Sp. z o.o.", "522-301-44-18", "faktury@netcomfiber.pl"
        )
        inv = Invoice(
            invoice_number=inv_no,
            vendor_name="NetCom Fiber Biznes Sp. z o.o.",
            vendor_nip="522-301-44-18",
            issue_date=today,
            due_date=today + timedelta(days=14),
            net_amount=net,
            vat_rate=23,
            vat_amount=vat,
            gross_amount=gross,
            currency="PLN",
            category="Biuro i media",
            status="pending_review",
            source="email",
            source_email="faktury@netcomfiber.pl",
            file_name=f"{inv_no.replace('/', '_')}.pdf",
            extraction_confidence=0.96,
            raw_excerpt=f"Faktura VAT nr {inv_no} — Łącze światłowodowe 1 Gb/s dla biura. Razem brutto: 664,20 PLN.",
            contractor_id=contractor.id,
        )
        db.add(inv)
        imported.append(inv)

    db.commit()
    for inv in imported:
        db.refresh(inv)
    return imported, f"Pobrano {len(imported)} nową fakturę PDF ze skrzynki demonstracyjnej."


def sync_invoices_from_email(db: Session, settings: Settings) -> tuple[str, list[Invoice], str]:
    if settings.imap_configured:
        try:
            imported, msg = _fetch_real_imap(db, settings)
            log = SyncLog(
                sync_type="imap",
                status="success",
                items_processed=len(imported),
                message=msg,
            )
            db.add(log)
            db.commit()
            return "imap", imported, msg
        except Exception as exc:
            err_msg = f"Błąd połączenia IMAP ({settings.imap_host}): {exc}"
            log = SyncLog(sync_type="imap", status="error", items_processed=0, message=err_msg[:390])
            db.add(log)
            db.commit()
            raise RuntimeError(err_msg) from exc

    imported, msg = _fetch_demo_inbox(db)
    log = SyncLog(
        sync_type="imap",
        status="success",
        items_processed=len(imported),
        message=msg,
    )
    db.add(log)
    db.commit()
    return "demo_inbox", imported, msg
