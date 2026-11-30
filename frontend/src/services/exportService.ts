import * as XLSX from "xlsx";
import type { Contractor, Inquiry, Invoice } from "../types";

const STATUS_LABELS: Record<string, string> = {
  pending_review: "Do weryfikacji",
  approved: "Zatwierdzona",
  paid: "Opłacona",
  overdue: "Po terminie",
};

const STAGE_LABELS: Record<string, string> = {
  new: "Nowe",
  quoting: "Wycena",
  offer_sent: "Wysłano ofertę",
  won: "Wygrane",
  lost: "Utracone",
};

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function exportDemoExcelWorkbook(
  invoices: Invoice[],
  inquiries: Inquiry[],
  contractors: Contractor[],
): void {
  const wb = XLSX.utils.book_new();

  const invRows = invoices.map((inv) => ({
    "Numer faktury": inv.invoice_number,
    Sprzedawca: inv.vendor_name,
    NIP: inv.vendor_nip ?? "",
    "Data wystawienia": inv.issue_date,
    "Termin płatności": inv.due_date,
    "Netto (PLN)": inv.net_amount,
    "VAT (%)": inv.vat_rate,
    "VAT (PLN)": inv.vat_amount,
    "Brutto (PLN)": inv.gross_amount,
    Kategoria: inv.category,
    Status: STATUS_LABELS[inv.status] ?? inv.status,
    Źródło: inv.source,
  }));

  const inqRows = inquiries.map((inq) => ({
    "Tytuł zapytania": inq.title,
    Klient: inq.client_name,
    "E-mail": inq.client_email ?? "",
    Telefon: inq.client_phone ?? "",
    Etap: STAGE_LABELS[inq.stage] ?? inq.stage,
    "Wartość (PLN)": inq.estimated_value,
    Termin: inq.deadline ?? "",
    Źródło: inq.source,
    Notatki: inq.notes ?? "",
  }));

  const conRows = contractors.map((c) => ({
    "Nazwa firmy": c.name,
    NIP: c.nip ?? "",
    "E-mail": c.email ?? "",
    Telefon: c.phone ?? "",
    Typ: c.contractor_type,
    "Liczba faktur": c.invoice_count,
    "Suma brutto (PLN)": c.total_gross,
    "Liczba zapytań": c.inquiry_count,
  }));

  const wsInv = XLSX.utils.json_to_sheet(invRows);
  const wsInq = XLSX.utils.json_to_sheet(inqRows);
  const wsCon = XLSX.utils.json_to_sheet(conRows);

  XLSX.utils.book_append_sheet(wb, wsInv, "Faktury");
  XLSX.utils.book_append_sheet(wb, wsInq, "Zapytania CRM");
  XLSX.utils.book_append_sheet(wb, wsCon, "Kontrahenci");

  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `fakturaflow_raport_${today}.xlsx`);
}

export function exportDemoCsv(invoices: Invoice[]): void {
  const headers = [
    "Numer faktury",
    "Sprzedawca",
    "NIP",
    "Data wystawienia",
    "Termin płatności",
    "Netto",
    "VAT (%)",
    "VAT",
    "Brutto",
    "Waluta",
    "Kategoria",
    "Status",
  ];
  const escapeCell = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const lines = [
    headers.map(escapeCell).join(";"),
    ...invoices.map((inv) =>
      [
        inv.invoice_number,
        inv.vendor_name,
        inv.vendor_nip ?? "",
        inv.issue_date,
        inv.due_date,
        inv.net_amount.toFixed(2).replace(".", ","),
        inv.vat_rate,
        inv.vat_amount.toFixed(2).replace(".", ","),
        inv.gross_amount.toFixed(2).replace(".", ","),
        inv.currency,
        inv.category,
        STATUS_LABELS[inv.status] ?? inv.status,
      ]
        .map(escapeCell)
        .join(";"),
    ),
  ];

  const today = new Date().toISOString().slice(0, 10);
  const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, `fakturaflow_faktury_${today}.csv`);
}

export function downloadBlobResponse(blob: Blob, filename: string): void {
  triggerDownload(blob, filename);
}
