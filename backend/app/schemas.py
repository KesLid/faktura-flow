from datetime import date, datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field


InvoiceStatus = Literal["pending_review", "approved", "paid", "overdue"]
InvoiceSource = Literal["email", "upload", "manual"]
InquiryStage = Literal["new", "quoting", "offer_sent", "won", "lost"]
InquirySource = Literal["email", "form", "phone", "referral"]
ContractorType = Literal["vendor", "client", "both"]


class ContractorBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    nip: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=40)
    address: str | None = Field(default=None, max_length=300)
    contractor_type: ContractorType = "vendor"
    notes: str | None = None


class ContractorCreate(ContractorBase):
    pass


class ContractorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    nip: str | None = Field(default=None, max_length=20)
    email: str | None = Field(default=None, max_length=200)
    phone: str | None = Field(default=None, max_length=40)
    address: str | None = Field(default=None, max_length=300)
    contractor_type: ContractorType | None = None
    notes: str | None = None


class ContractorRead(ContractorBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    invoice_count: int = 0
    total_gross: Decimal = Decimal("0.00")
    inquiry_count: int = 0


class InvoiceBase(BaseModel):
    invoice_number: str = Field(..., min_length=1, max_length=80)
    vendor_name: str = Field(..., min_length=1, max_length=200)
    vendor_nip: str | None = Field(default=None, max_length=20)
    issue_date: date
    due_date: date
    net_amount: Decimal = Field(..., ge=0)
    vat_rate: int = Field(default=23, ge=0, le=100)
    vat_amount: Decimal = Field(..., ge=0)
    gross_amount: Decimal = Field(..., ge=0)
    currency: str = "PLN"
    category: str = "Usługi obce"
    status: InvoiceStatus = "pending_review"
    source: InvoiceSource = "manual"
    source_email: str | None = None
    file_name: str | None = None
    extraction_confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    raw_excerpt: str | None = None
    notes: str | None = None
    contractor_id: int | None = None


class InvoiceCreate(InvoiceBase):
    pass


class InvoiceUpdate(BaseModel):
    invoice_number: str | None = None
    vendor_name: str | None = None
    vendor_nip: str | None = None
    issue_date: date | None = None
    due_date: date | None = None
    net_amount: Decimal | None = Field(default=None, ge=0)
    vat_rate: int | None = Field(default=None, ge=0, le=100)
    vat_amount: Decimal | None = Field(default=None, ge=0)
    gross_amount: Decimal | None = Field(default=None, ge=0)
    currency: str | None = None
    category: str | None = None
    status: InvoiceStatus | None = None
    notes: str | None = None


class InvoiceRead(InvoiceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class InquiryBase(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    client_name: str = Field(..., min_length=1, max_length=200)
    client_email: str | None = Field(default=None, max_length=200)
    client_phone: str | None = Field(default=None, max_length=40)
    source: InquirySource = "email"
    stage: InquiryStage = "new"
    estimated_value: Decimal = Field(default=Decimal("0.00"), ge=0)
    currency: str = "PLN"
    deadline: date | None = None
    notes: str | None = None
    contractor_id: int | None = None


class InquiryCreate(InquiryBase):
    pass


class InquiryUpdate(BaseModel):
    title: str | None = None
    client_name: str | None = None
    client_email: str | None = None
    client_phone: str | None = None
    source: InquirySource | None = None
    stage: InquiryStage | None = None
    estimated_value: Decimal | None = Field(default=None, ge=0)
    currency: str | None = None
    deadline: date | None = None
    notes: str | None = None
    contractor_id: int | None = None


class InquiryRead(InquiryBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class SyncLogRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sync_type: str
    status: str
    items_processed: int
    message: str
    created_at: datetime


class ImapSyncResponse(BaseModel):
    mode: Literal["imap", "demo_inbox"]
    imported_count: int
    invoices: list[InvoiceRead]
    message: str


class AutomationStatusResponse(BaseModel):
    imap_configured: bool
    imap_host: str
    imap_folder: str
    imap_subject_filter: str
    sheets_webhook_configured: bool
    database_dialect: str
    recent_logs: list[SyncLogRead]


class DashboardSummary(BaseModel):
    total_invoices: int
    pending_review_count: int
    overdue_count: int
    monthly_gross_total: Decimal
    monthly_net_total: Decimal
    active_inquiries_count: int
    pipeline_value: Decimal
    won_value: Decimal
    contractors_count: int
    last_sync_at: datetime | None
    category_breakdown: list[dict[str, str | float]]
