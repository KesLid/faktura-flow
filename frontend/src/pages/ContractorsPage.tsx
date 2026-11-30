import { useState } from "react";
import { Plus, Search, Trash2 } from "lucide-react";
import type { Contractor } from "../types";
import { CONTRACTOR_TYPE_LABEL, formatCurrency } from "../utils/format";

interface ContractorsPageProps {
  contractors: Contractor[];
  onOpenNew: () => void;
  onDelete: (id: number) => Promise<void>;
}

export function ContractorsPage({ contractors, onOpenNew, onDelete }: ContractorsPageProps) {
  const [search, setSearch] = useState("");

  const filtered = contractors.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.nip ?? "").toLowerCase().includes(q) ||
      (c.email ?? "").toLowerCase().includes(q)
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
            placeholder="Szukaj kontrahenta po nazwie, NIP, e-mail..."
          />
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenNew}>
          <Plus size={15} />
          Dodaj kontrahenta
        </button>
      </div>

      <section className="panel">
        <div className="table-wrap">
          <table className="ledger-table">
            <thead>
              <tr>
                <th>Firma</th>
                <th>NIP</th>
                <th>Relacja</th>
                <th>Kontakt</th>
                <th className="text-right">Faktury</th>
                <th className="text-right">Suma brutto</th>
                <th className="text-right">Zapytania</th>
                <th className="text-right">Akcje</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                    {c.address && (
                      <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{c.address}</div>
                    )}
                  </td>
                  <td className="mono">{c.nip || "—"}</td>
                  <td>
                    <span className="badge badge-slate">{CONTRACTOR_TYPE_LABEL[c.contractor_type]}</span>
                  </td>
                  <td>
                    <div style={{ fontSize: 13 }}>{c.email || "—"}</div>
                    <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>{c.phone || ""}</div>
                  </td>
                  <td className="text-right num">{c.invoice_count}</td>
                  <td className="text-right num" style={{ fontWeight: 600 }}>
                    {formatCurrency(c.total_gross)}
                  </td>
                  <td className="text-right num">{c.inquiry_count}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      aria-label={`Usuń ${c.name}`}
                      onClick={() => void onDelete(c.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: "center", padding: 32, color: "var(--ink-secondary)" }}>
                    Brak kontrahentów w bazie CRM.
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
