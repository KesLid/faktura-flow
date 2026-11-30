import { useRef, useState } from "react";
import { Download, FileSpreadsheet, FileUp, Mail, Search, Sparkles } from "lucide-react";
import { buildSampleInvoicePdfBlob } from "../services/pdfClientParser";
import type { Invoice, InvoiceStatus } from "../types";
import { formatCurrency, formatDate, INVOICE_STATUS_META } from "../utils/format";

interface InvoicesPageProps {
  invoices: Invoice[];
  onUploadPdf: (file: File) => Promise<void>;
  onSelectInvoice: (inv: Invoice) => void;
  onExportExcel: () => Promise<void>;
  onExportCsv: () => Promise<void>;
}

const FILTERS: Array<{ id: "all" | InvoiceStatus; label: string }> = [
  { id: "all", label: "Wszystkie" },
  { id: "pending_review", label: "Do weryfikacji" },
  { id: "approved", label: "Zatwierdzone" },
  { id: "paid", label: "Opłacone" },
  { id: "overdue", label: "Po terminie" },
];

export function InvoicesPage({
  invoices,
  onUploadPdf,
  onSelectInvoice,
  onExportExcel,
  onExportCsv,
}: InvoicesPageProps) {
  const [statusFilter, setStatusFilter] = useState<"all" | InvoiceStatus>("all");
  const [search, setSearch] = useState("");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const sampleCounter = useRef(1);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = invoices.filter((inv) => {
    if (statusFilter !== "all" && inv.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        inv.invoice_number.toLowerCase().includes(q) ||
        inv.vendor_name.toLowerCase().includes(q) ||
        (inv.vendor_nip ?? "").toLowerCase().includes(q) ||
        inv.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".pdf")) return;
    setUploading(true);
    try {
      await onUploadPdf(file);
    } finally {
      setUploading(false);
    }
  };

  const handleTestSamplePdf = async () => {
    const { blob, fileName } = buildSampleInvoicePdfBlob(sampleCounter.current++);
    const sampleFile = new File([blob], fileName, { type: "application/pdf" });
    await handleFile(sampleFile);
  };

  const handleDownloadSamplePdf = () => {
    const { blob, fileName } = buildSampleInvoicePdfBlob(sampleCounter.current++);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div
        className={`dropzone ${dragging ? "dragging" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFile(e.dataTransfer.files[0]);
        }}
      >
        <div>
          <div style={{ fontWeight: 700, fontSize: 14.5 }}>
            Przeciągnij fakturę PDF lub przetestuj ekstrakcję danych
          </div>
          <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
            Parser automatycznie wyodrębnia numer faktury, NIP, daty, kwoty netto/VAT/brutto oraz przypisuje kontrahenta w CRM.
          </div>
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            style={{ display: "none" }}
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp size={15} />
            {uploading ? "Przetwarzanie PDF..." : "Wgraj plik PDF"}
          </button>
          <button type="button" className="btn" disabled={uploading} onClick={handleTestSamplePdf}>
            <Sparkles size={15} />
            Wgraj przykładową fakturę PDF
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleDownloadSamplePdf}>
            <Download size={15} />
            Pobierz wzór PDF
          </button>
        </div>
      </div>

      <div className="toolbar">
        <div className="filter-tabs" role="tablist" aria-label="Filtr statusu faktur">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={statusFilter === f.id}
              className={`filter-tab ${statusFilter === f.id ? "active" : ""}`}
              onClick={() => setStatusFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <div className="search-box">
            <Search size={15} />
            <input
              className="input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Szukaj po numerze, NIP, firmie..."
            />
          </div>
          <button type="button" className="btn" onClick={onExportExcel}>
            <FileSpreadsheet size={15} />
            Excel (.xlsx)
          </button>
          <button type="button" className="btn" onClick={onExportCsv}>
            CSV
          </button>
        </div>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Numer faktury</th>
                <th>Sprzedawca i NIP</th>
                <th>Kategoria</th>
                <th>Wystawiona</th>
                <th>Termin</th>
                <th className="text-right">Netto</th>
                <th className="text-right">Brutto</th>
                <th>Odczyt</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((inv) => {
                const st = INVOICE_STATUS_META[inv.status];
                return (
                  <tr key={inv.id} className="clickable" onClick={() => onSelectInvoice(inv)}>
                    <td>
                      <div className="mono" style={{ fontWeight: 600 }}>
                        {inv.invoice_number}
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--ink-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                        {inv.source === "email" ? <Mail size={11} /> : <FileUp size={11} />}
                        {inv.file_name || "Wpis ręczny"}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 500 }}>{inv.vendor_name}</div>
                      <div className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                        {inv.vendor_nip ? `NIP ${inv.vendor_nip}` : "Brak NIP"}
                      </div>
                    </td>
                    <td>{inv.category}</td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(inv.issue_date)}
                    </td>
                    <td className="num" style={{ whiteSpace: "nowrap" }}>
                      {formatDate(inv.due_date)}
                    </td>
                    <td className="text-right num" style={{ whiteSpace: "nowrap" }}>
                      {formatCurrency(inv.net_amount, inv.currency)}
                    </td>
                    <td className="text-right num" style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                      {formatCurrency(inv.gross_amount, inv.currency)}
                    </td>
                    <td className="mono" style={{ color: "var(--ink-secondary)" }}>
                      {Math.round(inv.extraction_confidence * 100)}%
                    </td>
                    <td>
                      <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: 32, color: "var(--ink-secondary)" }}>
                    Brak faktur spełniających kryteria filtrowania.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
