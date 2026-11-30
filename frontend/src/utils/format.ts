import type { ContractorType, InquirySource, InquiryStage, InvoiceStatus } from "../types";

export function formatCurrency(amount: number, currency = "PLN"): string {
  return new Intl.NumberFormat("pl-PL", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return "Brak synchronizacji";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("pl-PL", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export const INVOICE_STATUS_META: Record<
  InvoiceStatus,
  { label: string; badgeClass: string }
> = {
  pending_review: { label: "Do weryfikacji", badgeClass: "badge-amber" },
  approved: { label: "Zatwierdzona", badgeClass: "badge-blue" },
  paid: { label: "Opłacona", badgeClass: "badge-green" },
  overdue: { label: "Po terminie", badgeClass: "badge-red" },
};

export const INQUIRY_STAGES: Array<{
  key: InquiryStage;
  label: string;
  badgeClass: string;
}> = [
  { key: "new", label: "Nowe", badgeClass: "badge-blue" },
  { key: "quoting", label: "Wycena", badgeClass: "badge-amber" },
  { key: "offer_sent", label: "Wysłano ofertę", badgeClass: "badge-slate" },
  { key: "won", label: "Wygrane", badgeClass: "badge-green" },
  { key: "lost", label: "Utracone", badgeClass: "badge-red" },
];

export const INQUIRY_SOURCE_LABEL: Record<InquirySource, string> = {
  email: "Poczta e-mail",
  form: "Formularz WWW",
  phone: "Telefon",
  referral: "Polecenie",
};

export const CONTRACTOR_TYPE_LABEL: Record<ContractorType, string> = {
  vendor: "Dostawca",
  client: "Klient",
  both: "Dostawca i klient",
};

export const INVOICE_CATEGORIES = [
  "Księgowość",
  "Hosting i IT",
  "Biuro i media",
  "Transport i paliwo",
  "Marketing",
  "Usługi obce",
];
