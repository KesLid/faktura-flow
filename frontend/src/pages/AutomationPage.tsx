import { Database, FileSpreadsheet, Mail, RefreshCw, RotateCcw, Send } from "lucide-react";
import type { AutomationStatus } from "../types";
import { formatDateTime } from "../utils/format";

interface AutomationPageProps {
  status: AutomationStatus | null;
  isDemoMode: boolean;
  syncing: boolean;
  onSyncEmail: () => Promise<void>;
  onExportExcel: () => Promise<void>;
  onExportCsv: () => Promise<void>;
  onSyncSheets: () => Promise<void>;
  onResetDemo: () => void;
}

export function AutomationPage({
  status,
  isDemoMode,
  syncing,
  onSyncEmail,
  onExportExcel,
  onExportCsv,
  onSyncSheets,
  onResetDemo,
}: AutomationPageProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div className="split-grid">
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Automatyczne pobieranie faktur z poczty (IMAP)</h2>
            <span className={`badge ${status?.imap_configured ? "badge-green" : "badge-amber"}`}>
              {status?.imap_configured ? "Aktywne połączenie IMAP" : "Tryb demonstracyjny"}
            </span>
          </div>
          <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div className="form-grid">
              <div className="field">
                <label>Serwer poczty</label>
                <div className="excerpt-box">{status?.imap_host || "—"}</div>
              </div>
              <div className="field">
                <label>Folder i filtr tematu</label>
                <div className="excerpt-box">
                  {status ? `${status.imap_folder} / słowo kluczowe: "${status.imap_subject_filter}"` : "—"}
                </div>
              </div>
            </div>

            <div style={{ fontSize: 13, color: "var(--ink-secondary)" }}>
              W środowisku Docker na serwerze VPS wystarczy uzupełnić zmienne{" "}
              <code className="mono">IMAP_HOST</code>, <code className="mono">IMAP_USERNAME</code> oraz{" "}
              <code className="mono">IMAP_PASSWORD</code> w pliku <code className="mono">.env</code>, aby pobierać
              załączniki PDF z prawdziwej skrzynki firmowej.
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" onClick={onSyncEmail} disabled={syncing}>
                <Mail size={15} />
                {syncing ? "Synchronizowanie..." : "Pobierz nowe faktury z poczty"}
              </button>
              {isDemoMode && (
                <button type="button" className="btn" onClick={onResetDemo}>
                  <RotateCcw size={15} />
                  Przywróć dane demonstracyjne
                </button>
              )}
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">Eksport do arkuszy i integracja CRM</h2>
            <span className="badge badge-slate">
              <Database size={12} />
              {status?.database_dialect || "PostgreSQL"}
            </span>
          </div>
          <div className="panel-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, fontSize: 13, color: "var(--ink-secondary)" }}>
              Wyeksportuj wieloarkuszowy plik Excel (<code className="mono">.xlsx</code> z zakładkami Faktury,
              Zapytania CRM i Kontrahenci), arkusz <code className="mono">.csv</code> gotowy dla polskiego Excela lub
              wyślij wiersze do Google Sheets przez webhook.
            </p>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn btn-primary" onClick={onExportExcel}>
                <FileSpreadsheet size={15} />
                Pobierz skoroszyt Excel (.xlsx)
              </button>
              <button type="button" className="btn" onClick={onExportCsv}>
                Pobierz CSV
              </button>
              <button type="button" className="btn" onClick={onSyncSheets}>
                <Send size={15} />
                Wyślij do Google Sheets
              </button>
            </div>
          </div>
        </section>
      </div>

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Dziennik operacji i synchronizacji</h2>
          <span style={{ fontSize: 12, color: "var(--ink-muted)" }}>
            <RefreshCw size={12} style={{ verticalAlign: "-2px", marginRight: 5 }} />
            Ostatnie zdarzenia
          </span>
        </div>
        <div className="table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Data i godzina</th>
                <th>Typ</th>
                <th>Przetworzono</th>
                <th>Status</th>
                <th>Opis</th>
              </tr>
            </thead>
            <tbody>
              {(status?.recent_logs ?? []).map((log) => (
                <tr key={log.id}>
                  <td className="num" style={{ whiteSpace: "nowrap" }}>
                    {formatDateTime(log.created_at)}
                  </td>
                  <td className="mono">{log.sync_type}</td>
                  <td className="num">{log.items_processed}</td>
                  <td>
                    <span
                      className={`badge ${
                        log.status === "success"
                          ? "badge-green"
                          : log.status === "warning"
                            ? "badge-amber"
                            : "badge-red"
                      }`}
                    >
                      {log.status === "success" ? "Sukces" : log.status === "warning" ? "Ostrzeżenie" : "Błąd"}
                    </span>
                  </td>
                  <td>{log.message}</td>
                </tr>
              ))}
              {(!status || status.recent_logs.length === 0) && (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: 24, color: "var(--ink-secondary)" }}>
                    Brak zapisanych logów synchronizacji.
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
