from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Contractor, Inquiry, Invoice, SyncLog
from app.schemas import DashboardSummary

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummary)
def get_dashboard_summary(db: Session = Depends(get_db)) -> DashboardSummary:
    invoices = db.query(Invoice).all()
    inquiries = db.query(Inquiry).all()
    contractors_count = db.query(Contractor).count()
    last_log = db.query(SyncLog).order_by(SyncLog.created_at.desc()).first()

    monthly_gross = sum((inv.gross_amount for inv in invoices), Decimal("0.00"))
    monthly_net = sum((inv.net_amount for inv in invoices), Decimal("0.00"))
    pending_count = sum(1 for inv in invoices if inv.status == "pending_review")
    overdue_count = sum(1 for inv in invoices if inv.status == "overdue")

    active_stages = {"new", "quoting", "offer_sent"}
    active_inquiries = [i for i in inquiries if i.stage in active_stages]
    pipeline_value = sum((i.estimated_value for i in active_inquiries), Decimal("0.00"))
    won_value = sum((i.estimated_value for i in inquiries if i.stage == "won"), Decimal("0.00"))

    totals_by_cat: dict[str, Decimal] = {}
    for inv in invoices:
        totals_by_cat[inv.category] = totals_by_cat.get(inv.category, Decimal("0.00")) + inv.gross_amount

    category_breakdown = [
        {"category": cat, "total": float(amount)}
        for cat, amount in sorted(totals_by_cat.items(), key=lambda x: x[1], reverse=True)
    ]

    return DashboardSummary(
        total_invoices=len(invoices),
        pending_review_count=pending_count,
        overdue_count=overdue_count,
        monthly_gross_total=monthly_gross,
        monthly_net_total=monthly_net,
        active_inquiries_count=len(active_inquiries),
        pipeline_value=pipeline_value,
        won_value=won_value,
        contractors_count=contractors_count,
        last_sync_at=last_log.created_at if last_log else None,
        category_breakdown=category_breakdown,
    )
