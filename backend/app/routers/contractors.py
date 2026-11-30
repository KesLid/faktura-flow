from decimal import Decimal
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Contractor
from app.schemas import ContractorCreate, ContractorRead, ContractorUpdate

router = APIRouter(prefix="/api/contractors", tags=["contractors"])


def _to_read(c: Contractor) -> ContractorRead:
    total_gross = sum((inv.gross_amount for inv in c.invoices), Decimal("0.00"))
    return ContractorRead(
        id=c.id,
        name=c.name,
        nip=c.nip,
        email=c.email,
        phone=c.phone,
        address=c.address,
        contractor_type=c.contractor_type,  # type: ignore[arg-type]
        notes=c.notes,
        created_at=c.created_at,
        invoice_count=len(c.invoices),
        total_gross=total_gross,
        inquiry_count=len(c.inquiries),
    )


@router.get("", response_model=list[ContractorRead])
def list_contractors(
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[ContractorRead]:
    query = db.query(Contractor)
    if search:
        like = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Contractor.name.ilike(like),
                Contractor.nip.ilike(like),
                Contractor.email.ilike(like),
            )
        )
    contractors = query.order_by(Contractor.name.asc()).all()
    return [_to_read(c) for c in contractors]


@router.post("", response_model=ContractorRead, status_code=status.HTTP_201_CREATED)
def create_contractor(payload: ContractorCreate, db: Session = Depends(get_db)) -> ContractorRead:
    if payload.nip:
        duplicate = db.query(Contractor).filter(Contractor.nip == payload.nip).first()
        if duplicate:
            raise HTTPException(status_code=409, detail="Kontrahent z tym numerem NIP już istnieje.")

    contractor = Contractor(**payload.model_dump())
    db.add(contractor)
    db.commit()
    db.refresh(contractor)
    return _to_read(contractor)


@router.patch("/{contractor_id}", response_model=ContractorRead)
def update_contractor(
    contractor_id: int,
    payload: ContractorUpdate,
    db: Session = Depends(get_db),
) -> ContractorRead:
    contractor = db.query(Contractor).filter(Contractor.id == contractor_id).first()
    if not contractor:
        raise HTTPException(status_code=404, detail="Nie znaleziono kontrahenta.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(contractor, field, value)

    db.commit()
    db.refresh(contractor)
    return _to_read(contractor)


@router.delete("/{contractor_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_contractor(contractor_id: int, db: Session = Depends(get_db)) -> None:
    contractor = db.query(Contractor).filter(Contractor.id == contractor_id).first()
    if not contractor:
        raise HTTPException(status_code=404, detail="Nie znaleziono kontrahenta.")
    db.delete(contractor)
    db.commit()
