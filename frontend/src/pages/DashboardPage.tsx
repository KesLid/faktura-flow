import { CheckCircle2, FileUp, Mail, RefreshCw } from "lucide-react";
import type { ActiveTab, DashboardSummary, Inquiry, Invoice } from "../types";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  INQUIRY_STAGES,
  INVOICE_STATUS_META,
} from "../utils/format";

interface DashboardPageProps {
  summary: DashboardSummary | null;
  invoices: Invoice[];
  inquiries: Inquiry[];
  syncing: boolean;
  onSyncEmail: () => Promise<void>;
  onSelectInvoice: (inv: Invoice) => void;
  onNavigate: (tab: ActiveTab) => void;
}

export function DashboardPage({
  summary,
  invoices,
  inquiries,
  syncing,
  onSyncEmail,
  onSelectInvoice,
  onNavigate,
}: DashboardPageProps) {
  const pendingInvoices = invoices.filter((i) => i.status === "pending_review");
  const recentInvoices = invoices.slice(0, 6);
  const activeInquiries = inquiries.filter((q) => q.stage !== "won" && q.stage !== "lost").slice(0, 5);
  const maxCategory = Math.max(1, ...(summary?.category_breakdown.map((c) => c.total) ?? [1]));

  return (
    <div>
      <section className="kpi-strip" aria-label="Kluczowe wskaźniki">
        <div className="kpi-cell">
          <div className="kpi-label">Faktury do weryfikacji</div>
          <div className="kpi-value" style={{ color: pendingInvoices.length > 0 ? "var(--amber-text)" : "var(--accent-primary)" }}>
            {summary?.pending_review_count ?? 0}
          </div>
          <div className="kpi-meta">
            Po terminie: <strong className="num">{summary?.overdue_count ?? 0}</strong> • Wszystkich:{" "}
            <strong className="num">{summary?.total_invoices ?? 0}</strong>
          </div>
        </div>

        <div className="kpi-cell">
          <div className="kpi-label">Suma kosztów brutto</div>
          <div className="kpi-value">{formatCurrency(summary?.monthly_gross_total ?? 0)}</div>
          <div className="kpi-meta num">
            Netto: {formatCurrency(summary?.monthly_net_total ?? 0)}
          </div>
        </div>

        <div className="kpi-cell">
          <div className="kpi-label">Aktywne zapytania CRM</div>
          <div className="kpi-value">{summary?.active_inquiries_count ?? 0}</div>
          <div className="kpi-meta num">
            Wartość lejka: {formatCurrency(summary?.pipeline_value ?? 0)}
          </div>
        </div>

        <div className="kpi-cell">
          <div className="kpi-label">Wygrane oferty</div>
          <div className="kpi-value" style={{ color: "var(--accent-primary)" }}>
            {formatCurrency(summary?.won_value ?? 0)}
          </div>
          <div className="kpi-meta">
            Ostatni import: {formatDateTime(summary?.last_sync_at ?? null)}
          </div>
        </div>
      </section>

      <div className="split-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Ostatnie faktury z poczty i PDF</h2>
              <div style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                Kliknij dowolny wiersz, aby sprawdzić wyodrębnione pola i zatwierdzić do CRM
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" className="btn btn-sm" onClick={onSyncEmail} disabled={syncing}>
                <RefreshCw size={14} />
                {syncing ? "Pobieranie..." : "Pobierz z poczty"}
              </button>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate("invoices")}>
                Wszystkie
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Faktura</th>
                  <th>Sprzedawca</th>
                  <th>Termin</th>
                  <th className="text-right">Brutto</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentInvoices.map((inv) => {
                  const st = INVOICE_STATUS_META[inv.status];
                  return (
                    <tr key={inv.id} className="clickable" onClick={() => onSelectInvoice(inv)}>
                      <td>
                        <div className="mono" style={{ fontWeight: 600 }}>
                          {inv.invoice_number}
                        </div>
                        <div style={{ fontSize: 11.5, color: "var(--ink-muted)", display: "flex", alignItems: "center", gap: 4 }}>
                          {inv.source === "email" ? <Mail size={11} /> : <FileUp size={11} />}
                          {inv.source === "email" ? "IMAP" : "Plik PDF"} • {Math.round(inv.extraction_confidence * 100)}%
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500 }}>{inv.vendor_name}</div>
                        <div className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          {inv.vendor_nip ? `NIP ${inv.vendor_nip}` : inv.category}
                        </div>
                      </td>
                      <td className="num" style={{ whiteSpace: "nowrap" }}>
                        {formatDate(inv.due_date)}
                      </td>
                      <td className="text-right num" style={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                        {formatCurrency(inv.gross_amount, inv.currency)}
                      </td>
                      <td>
                        <span className={`badge ${st.badgeClass}`}>{st.label}</span>
                      </td>
                    </tr>
                  );
                })}
                {recentInvoices.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ textAlign: "center", padding: 28, color: "var(--ink-secondary)" }}>
                      Brak faktur. Pobierz dokumenty z poczty lub wgraj pierwszy plik PDF.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Aktywne zapytania klientów</h2>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => onNavigate("inquiries")}>
                Otwórz CRM
              </button>
            </div>
            <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {activeInquiries.map((inq) => {
                const stageMeta = INQUIRY_STAGES.find((s) => s.key === inq.stage);
                return (
                  <div
                    key={inq.id}
                    style={{
                      paddingBottom: 12,
                      borderBottom: "1px solid var(--border-hairline)",
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 12,
                      alignItems: "flex-start",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{inq.title}</div>
                      <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                        {inq.client_name} • termin: {formatDate(inq.deadline)}
                      </div>
                    </div>
                    <div style={{ textAlign: "right", flexShrink: 0 }}>
                      <div className="num" style={{ fontWeight: 700, fontSize: 13 }}>
                        {formatCurrency(inq.estimated_value, inq.currency)}
                      </div>
                      {stageMeta && (
                        <span className={`badge ${stageMeta.badgeClass}`} style={{ marginTop: 4 }}>
                          {stageMeta.label}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
              {activeInquiries.length === 0 && (
                <div style={{ color: "var(--ink-secondary)", fontSize: 13 }}>
                  Wszystkie zapytania zostały już rozliczone.
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">Koszty według kategorii</h2>
              <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                <CheckCircle2 size={13} style={{ verticalAlign: "-2px", marginRight: 4 }} />
                Auto-kategoryzacja PDF
              </span>
            </div>
            <div className="panel-body">
              {(summary?.category_breakdown ?? []).map((item) => (
                <div key={item.category} className="bar-row">
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
                    <span style={{ fontWeight: 500 }}>{item.category}</span>
                    <span className="num" style={{ fontWeight: 600 }}>
                      {formatCurrency(item.total)}
                    </span>
                  </div>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${Math.max(6, Math.round((item.total / maxCategory) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
