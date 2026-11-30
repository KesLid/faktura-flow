import { useState } from "react";
import { LayoutGrid, List, Plus, Search, Trash2 } from "lucide-react";
import type { Inquiry, InquiryStage } from "../types";
import { formatCurrency, formatDate, INQUIRY_SOURCE_LABEL, INQUIRY_STAGES } from "../utils/format";

interface InquiriesPageProps {
  inquiries: Inquiry[];
  onOpenNew: () => void;
  onUpdateStage: (id: number, stage: InquiryStage) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function InquiriesPage({
  inquiries,
  onOpenNew,
  onUpdateStage,
  onDelete,
}: InquiriesPageProps) {
  const [view, setView] = useState<"kanban" | "list">("kanban");
  const [search, setSearch] = useState("");

  const filtered = inquiries.filter((q) => {
    if (!search.trim()) return true;
    const s = search.trim().toLowerCase();
    return (
      q.title.toLowerCase().includes(s) ||
      q.client_name.toLowerCase().includes(s) ||
      (q.notes ?? "").toLowerCase().includes(s)
    );
  });

  return (
    <div>
      <div className="toolbar">
        <div className="search-box" style={{ minWidth: 280 }}>
          <Search size={15} />
          <input
            className="input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Szukaj zapytań, klientów, notatek..."
          />
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div className="filter-tabs" role="group" aria-label="Widok zapytań">
            <button
              type="button"
              className={`filter-tab ${view === "kanban" ? "active" : ""}`}
              onClick={() => setView("kanban")}
            >
              <LayoutGrid size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              Tablica
            </button>
            <button
              type="button"
              className={`filter-tab ${view === "list" ? "active" : ""}`}
              onClick={() => setView("list")}
            >
              <List size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />
              Lista
            </button>
          </div>
          <button type="button" className="btn btn-primary" onClick={onOpenNew}>
            <Plus size={15} />
            Nowe zapytanie
          </button>
        </div>
      </div>

      {view === "kanban" ? (
        <div className="kanban-grid">
          {INQUIRY_STAGES.map((stage) => {
            const stageItems = filtered.filter((q) => q.stage === stage.key);
            const sum = stageItems.reduce((acc, q) => acc + q.estimated_value, 0);
            return (
              <div key={stage.key} className="kanban-col">
                <div className="kanban-col-head">
                  <span className={`badge ${stage.badgeClass}`}>{stage.label}</span>
                  <span className="num" style={{ fontSize: 12, color: "var(--ink-secondary)" }}>
                    {stageItems.length} • {formatCurrency(sum)}
                  </span>
                </div>

                {stageItems.map((inq) => (
                  <article key={inq.id} className="kanban-card">
                    <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.35 }}>{inq.title}</div>
                    <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>{inq.client_name}</div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: 12,
                        color: "var(--ink-muted)",
                        marginTop: 2,
                      }}
                    >
                      <span>{INQUIRY_SOURCE_LABEL[inq.source]}</span>
                      <span className="num">{formatDate(inq.deadline)}</span>
                    </div>
                    <div className="num" style={{ fontWeight: 700, color: "var(--accent-primary)", marginTop: 2 }}>
                      {formatCurrency(inq.estimated_value, inq.currency)}
                    </div>
                    {inq.notes && (
                      <p style={{ margin: "2px 0 4px", fontSize: 12, color: "var(--ink-secondary)", lineHeight: 1.45 }}>
                        {inq.notes}
                      </p>
                    )}

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 6,
                        paddingTop: 6,
                        borderTop: "1px solid var(--border-hairline)",
                      }}
                    >
                      <select
                        aria-label={`Zmień etap dla ${inq.title}`}
                        className="select"
                        style={{ padding: "4px 6px", fontSize: 12 }}
                        value={inq.stage}
                        onChange={(e) => void onUpdateStage(inq.id, e.target.value as InquiryStage)}
                      >
                        {INQUIRY_STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label="Usuń zapytanie"
                        onClick={() => void onDelete(inq.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </article>
                ))}

                {stageItems.length === 0 && (
                  <div style={{ fontSize: 12, color: "var(--ink-muted)", padding: "12px 6px" }}>
                    Brak zapytań na tym etapie.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <section className="panel">
          <div className="table-wrap">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Zapytanie</th>
                  <th>Klient</th>
                  <th>Źródło</th>
                  <th>Termin</th>
                  <th className="text-right">Wartość</th>
                  <th>Etap</th>
                  <th className="text-right">Akcje</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inq) => (
                  <tr key={inq.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{inq.title}</div>
                      {inq.notes && (
                        <div style={{ fontSize: 12, color: "var(--ink-secondary)", maxWidth: 380 }}>
                          {inq.notes}
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{inq.client_name}</div>
                      <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{inq.client_email || inq.client_phone || "—"}</div>
                    </td>
                    <td>{INQUIRY_SOURCE_LABEL[inq.source]}</td>
                    <td className="num">{formatDate(inq.deadline)}</td>
                    <td className="text-right num" style={{ fontWeight: 700 }}>
                      {formatCurrency(inq.estimated_value, inq.currency)}
                    </td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 150, padding: "5px 8px", fontSize: 12.5 }}
                        value={inq.stage}
                        onChange={(e) => void onUpdateStage(inq.id, e.target.value as InquiryStage)}
                      >
                        {INQUIRY_STAGES.map((s) => (
                          <option key={s.key} value={s.key}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        aria-label="Usuń zapytanie"
                        onClick={() => void onDelete(inq.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
