from datetime import date
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import Contractor, Inquiry, Invoice, SyncLog
from app.schemas import AutomationStatusResponse, SyncLogRead
from app.services.spreadsheet_exporter import (
    build_excel_workbook,
    build_invoices_csv,
    push_to_sheets_webhook,
)

router = APIRouter(prefix="/api/automation", tags=["automation"])


@router.get("/status", response_model=AutomationStatusResponse)
def get_automation_status(db: Session = Depends(get_db)) -> AutomationStatusResponse:
    settings = get_settings()
    logs = db.query(SyncLog).order_by(SyncLog.created_at.desc()).limit(12).all()
    dialect = db.bind.dialect.name if db.bind is not None else "unknown"
    return AutomationStatusResponse(
        imap_configured=settings.imap_configured,
        imap_host=settings.imap_host or "tryb demonstracyjny (brak skonfigurowanego hosta IMAP)",
        imap_folder=settings.imap_folder,
        imap_subject_filter=settings.imap_subject_filter,
        sheets_webhook_configured=bool(settings.sheets_webhook_url),
        database_dialect=dialect,
        recent_logs=[SyncLogRead.model_validate(l) for l in logs],
    )


@router.get("/export/xlsx")
def export_excel(db: Session = Depends(get_db)) -> Response:
    invoices = db.query(Invoice).order_by(Invoice.issue_date.desc()).all()
    inquiries = db.query(Inquiry).order_by(Inquiry.created_at.desc()).all()
    contractors = db.query(Contractor).order_by(Contractor.name.asc()).all()

    data = build_excel_workbook(invoices, inquiries, contractors)
    db.add(
        SyncLog(
            sync_type="xlsx_export",
            status="success",
            items_processed=len(invoices),
            message=f"Wygenerowano skoroszyt Excel (.xlsx) z {len(invoices)} fakturami i {len(inquiries)} zapytaniami.",
        )
    )
    db.commit()

    filename = f"fakturaflow_raport_{date.today().isoformat()}.xlsx"
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/export/csv")
def export_csv(db: Session = Depends(get_db)) -> Response:
    invoices = db.query(Invoice).order_by(Invoice.issue_date.desc()).all()
    data = build_invoices_csv(invoices)
    filename = f"fakturaflow_faktury_{date.today().isoformat()}.csv"
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/sync-sheets")
def sync_google_sheets(db: Session = Depends(get_db)) -> dict[str, str | int]:
    settings = get_settings()
    invoices = db.query(Invoice).order_by(Invoice.issue_date.desc()).all()

    if not settings.sheets_webhook_url:
        msg = f"Zasymulowano synchronizację {len(invoices)} faktur do arkusza (ustaw SHEETS_WEBHOOK_URL, aby wysyłać na żywo)."
        db.add(
            SyncLog(
                sync_type="sheets_export",
                status="success",
                items_processed=len(invoices),
                message=msg,
            )
        )
        db.commit()
        return {"status": "simulated", "rows_synced": len(invoices), "message": msg}

    ok, msg = push_to_sheets_webhook(settings.sheets_webhook_url, invoices)
    db.add(
        SyncLog(
            sync_type="sheets_export",
            status="success" if ok else "error",
            items_processed=len(invoices) if ok else 0,
            message=msg[:390],
        )
    )
    db.commit()
    if not ok:
        raise HTTPException(status_code=502, detail=msg)
    return {"status": "synced", "rows_synced": len(invoices), "message": msg}
