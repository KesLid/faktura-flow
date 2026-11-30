export type InvoiceStatus = "pending_review" | "approved" | "paid" | "overdue";
export type InvoiceSource = "email" | "upload" | "manual";
export type InquiryStage = "new" | "quoting" | "offer_sent" | "won" | "lost";
export type InquirySource = "email" | "form" | "phone" | "referral";
export type ContractorType = "vendor" | "client" | "both";

export interface Contractor {
  id: number;
  name: string;
  nip: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  contractor_type: ContractorType;
  notes: string | null;
  created_at: string;
  invoice_count: number;
  total_gross: number;
  inquiry_count: number;
}

export interface Invoice {
  id: number;
  invoice_number: string;
  vendor_name: string;
  vendor_nip: string | null;
  issue_date: string;
  due_date: string;
  net_amount: number;
  vat_rate: number;
  vat_amount: number;
  gross_amount: number;
  currency: string;
  category: string;
  status: InvoiceStatus;
  source: InvoiceSource;
  source_email: string | null;
  file_name: string | null;
  extraction_confidence: number;
  raw_excerpt: string | null;
  notes: string | null;
  contractor_id: number | null;
  created_at: string;
}

export interface Inquiry {
  id: number;
  title: string;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  source: InquirySource;
  stage: InquiryStage;
  estimated_value: number;
  currency: string;
  deadline: string | null;
  notes: string | null;
  contractor_id: number | null;
  created_at: string;
  updated_at: string;
}

export interface SyncLog {
  id: number;
  sync_type: "imap" | "sheets_export" | "xlsx_export";
  status: "success" | "warning" | "error";
  items_processed: number;
  message: string;
  created_at: string;
}

export interface DashboardSummary {
  total_invoices: number;
  pending_review_count: number;
  overdue_count: number;
  monthly_gross_total: number;
  monthly_net_total: number;
  active_inquiries_count: number;
  pipeline_value: number;
  won_value: number;
  contractors_count: number;
  last_sync_at: string | null;
  category_breakdown: Array<{ category: string; total: number }>;
}

export interface AutomationStatus {
  imap_configured: boolean;
  imap_host: string;
  imap_folder: string;
  imap_subject_filter: string;
  sheets_webhook_configured: boolean;
  database_dialect: string;
  recent_logs: SyncLog[];
}

export interface ImapSyncResponse {
  mode: "imap" | "demo_inbox";
  imported_count: number;
  invoices: Invoice[];
  message: string;
}

export type ActiveTab = "dashboard" | "invoices" | "inquiries" | "contractors" | "automation";
