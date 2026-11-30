from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Contractor, Inquiry
from app.schemas import InquiryCreate, InquiryRead, InquiryUpdate

router = APIRouter(prefix="/api/inquiries", tags=["inquiries"])


@router.get("", response_model=list[InquiryRead])
def list_inquiries(
    stage: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[Inquiry]:
    query = db.query(Inquiry)
    if stage and stage != "all":
        query = query.filter(Inquiry.stage == stage)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Inquiry.title.ilike(like),
                Inquiry.client_name.ilike(like),
                Inquiry.notes.ilike(like),
            )
        )
    return query.order_by(Inquiry.created_at.desc(), Inquiry.id.desc()).all()


@router.post("", response_model=InquiryRead, status_code=status.HTTP_201_CREATED)
def create_inquiry(payload: InquiryCreate, db: Session = Depends(get_db)) -> Inquiry:
    contractor_id = payload.contractor_id
    if contractor_id is None:
        existing = db.query(Contractor).filter(Contractor.name == payload.client_name).first()
        if existing:
            contractor_id = existing.id
        else:
            new_contractor = Contractor(
                name=payload.client_name,
                email=payload.client_email,
                phone=payload.client_phone,
                contractor_type="client",
                notes="Dodano automatycznie z zapytania CRM.",
            )
            db.add(new_contractor)
            db.flush()
            contractor_id = new_contractor.id

    inquiry = Inquiry(**payload.model_dump(exclude={"contractor_id"}), contractor_id=contractor_id)
    db.add(inquiry)
    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.patch("/{inquiry_id}", response_model=InquiryRead)
def update_inquiry(
    inquiry_id: int,
    payload: InquiryUpdate,
    db: Session = Depends(get_db),
) -> Inquiry:
    inquiry = db.query(Inquiry).filter(Inquiry.id == inquiry_id).first()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Nie znaleziono zapytania.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(inquiry, field, value)

    db.commit()
    db.refresh(inquiry)
    return inquiry


@router.delete("/{inquiry_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_inquiry(inquiry_id: int, db: Session = Depends(get_db)) -> None:
    inquiry = db.query(Inquiry).filter(Inquiry.id == inquiry_id).first()
    if not inquiry:
        raise HTTPException(status_code=404, detail="Nie znaleziono zapytania.")
    db.delete(inquiry)
    db.commit()
