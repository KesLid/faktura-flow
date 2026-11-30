from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import Invoice
from app.schemas import ImapSyncResponse, InvoiceCreate, InvoiceRead, InvoiceUpdate
from app.services.email_fetcher import sync_invoices_from_email, upsert_contractor_from_invoice
from app.services.pdf_parser import parse_invoice_pdf

router = APIRouter(prefix="/api/invoices", tags=["invoices"])


@router.get("", response_model=list[InvoiceRead])
def list_invoices(
    status_filter: str | None = Query(default=None, alias="status"),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[Invoice]:
    query = db.query(Invoice)
    if status_filter and status_filter != "all":
        query = query.filter(Invoice.status == status_filter)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Invoice.invoice_number.ilike(like),
                Invoice.vendor_name.ilike(like),
                Invoice.vendor_nip.ilike(like),
                Invoice.category.ilike(like),
            )
        )
    return query.order_by(Invoice.issue_date.desc(), Invoice.id.desc()).all()


@router.post("", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
def create_invoice(payload: InvoiceCreate, db: Session = Depends(get_db)) -> Invoice:
    contractor_id = payload.contractor_id
    if contractor_id is None:
        contractor = upsert_contractor_from_invoice(
            db, payload.vendor_name, payload.vendor_nip, payload.source_email
        )
        contractor_id = contractor.id

    invoice = Invoice(**payload.model_dump(exclude={"contractor_id"}), contractor_id=contractor_id)
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice


@router.post("/upload-pdf", response_model=InvoiceRead, status_code=status.HTTP_201_CREATED)
async def upload_invoice_pdf(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
) -> Invoice:
    filename = file.filename or "faktura.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Obsługiwane są wyłącznie pliki PDF.")

    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="Przesłany plik PDF jest pusty.")

    extracted = parse_invoice_pdf(raw_bytes, filename=filename)
    contractor = upsert_contractor_from_invoice(db, extracted.vendor_name, extracted.vendor_nip)

    invoice = Invoice(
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
        source="upload",
        file_name=filename[:255],
        extraction_confidence=extracted.extraction_confidence,
        raw_excerpt=extracted.raw_excerpt,
        contractor_id=contractor.id,
    )
    db.add(invoice)
    db.commit()
    db.refresh(invoice)
    return invoice


@router.post("/sync-email", response_model=ImapSyncResponse)
def sync_email_invoices(db: Session = Depends(get_db)) -> ImapSyncResponse:
    settings = get_settings()
    try:
        mode, invoices, message = sync_invoices_from_email(db, settings)
    except RuntimeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc

    return ImapSyncResponse(
        mode=mode,  # type: ignore[arg-type]
        imported_count=len(invoices),
        invoices=[InvoiceRead.model_validate(inv) for inv in invoices],
        message=message,
    )


@router.patch("/{invoice_id}", response_model=InvoiceRead)
def update_invoice(
    invoice_id: int,
    payload: InvoiceUpdate,
    db: Session = Depends(get_db),
) -> Invoice:
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Nie znaleziono faktury.")

    updates = payload.model_dump(exclude_unset=True)
    for field, value in updates.items():
        setattr(invoice, field, value)

    if "vendor_name" in updates or "vendor_nip" in updates or updates.get("status") == "approved":
        contractor = upsert_contractor_from_invoice(
            db, invoice.vendor_name, invoice.vendor_nip, invoice.source_email
        )
        invoice.contractor_id = contractor.id

    db.commit()
    db.refresh(invoice)
    return invoice


@router.delete("/{invoice_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_invoice(invoice_id: int, db: Session = Depends(get_db)) -> None:
    invoice = db.query(Invoice).filter(Invoice.id == invoice_id).first()
    if not invoice:
        raise HTTPException(status_code=404, detail="Nie znaleziono faktury.")
    db.delete(invoice)
    db.commit()
