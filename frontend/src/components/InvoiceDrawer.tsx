import { useEffect, useState } from "react";
import { CheckCircle2, Mail, Trash2, X } from "lucide-react";
import type { Invoice, InvoiceStatus } from "../types";
import { INVOICE_CATEGORIES, INVOICE_STATUS_META } from "../utils/format";

interface InvoiceDrawerProps {
  invoice: Invoice | null;
  onClose: () => void;
  onSave: (id: number, patch: Partial<Invoice>) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}

export function InvoiceDrawer({ invoice, onClose, onSave, onDelete }: InvoiceDrawerProps) {
  const [form, setForm] = useState({
    invoice_number: "",
    vendor_name: "",
    vendor_nip: "",
    issue_date: "",
    due_date: "",
    net_amount: "0",
    vat_rate: "23",
    vat_amount: "0",
    gross_amount: "0",
    category: "Usługi obce",
    status: "pending_review" as InvoiceStatus,
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    setForm({
      invoice_number: invoice.invoice_number,
      vendor_name: invoice.vendor_name,
      vendor_nip: invoice.vendor_nip ?? "",
      issue_date: invoice.issue_date,
      due_date: invoice.due_date,
      net_amount: String(invoice.net_amount),
      vat_rate: String(invoice.vat_rate),
      vat_amount: String(invoice.vat_amount),
      gross_amount: String(invoice.gross_amount),
      category: invoice.category,
      status: invoice.status,
      notes: invoice.notes ?? "",
    });
  }, [invoice]);

  if (!invoice) return null;

  const recalcFromNet = (netStr: string, rateStr: string) => {
    const net = Number.parseFloat(netStr) || 0;
    const rate = Number.parseInt(rateStr, 10) || 0;
    const vat = Math.round(net * rate) / 100;
    const gross = Math.round((net + vat) * 100) / 100;
    setForm((prev) => ({
      ...prev,
      net_amount: netStr,
      vat_rate: rateStr,
      vat_amount: vat.toFixed(2),
      gross_amount: gross.toFixed(2),
    }));
  };

  const handleSubmit = async (overrideStatus?: InvoiceStatus) => {
    setSaving(true);
    try {
      await onSave(invoice.id, {
        invoice_number: form.invoice_number.trim(),
        vendor_name: form.vendor_name.trim(),
        vendor_nip: form.vendor_nip.trim() || null,
        issue_date: form.issue_date,
        due_date: form.due_date,
        net_amount: Number.parseFloat(form.net_amount) || 0,
        vat_rate: Number.parseInt(form.vat_rate, 10) || 23,
        vat_amount: Number.parseFloat(form.vat_amount) || 0,
        gross_amount: Number.parseFloat(form.gross_amount) || 0,
        category: form.category,
        status: overrideStatus ?? form.status,
        notes: form.notes.trim() || null,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const confidencePct = Math.round(invoice.extraction_confidence * 100);
  const statusMeta = INVOICE_STATUS_META[invoice.status];

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Weryfikacja faktury PDF" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong className="mono">{invoice.invoice_number}</strong>
              <span className={`badge ${statusMeta.badgeClass}`}>{statusMeta.label}</span>
            </div>
            <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 3 }}>
              {invoice.file_name || "Wpis ręczny"}
              {invoice.source_email ? ` • od ${invoice.source_email}` : ""}
            </div>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Zamknij panel">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "10px 12px",
              borderRadius: "var(--radius-sm)",
              background: "var(--accent-tint)",
              border: "1px solid #bfe0db",
              fontSize: 12.5,
            }}
          >
            <span style={{ display: "flex", alignItems: "center", gap: 7, color: "var(--accent-primary)", fontWeight: 600 }}>
              <Mail size={15} />
              Pewność odczytu danych z PDF
            </span>
            <strong className="mono" style={{ color: "var(--accent-primary)" }}>
              {confidencePct}%
            </strong>
          </div>

          {invoice.raw_excerpt && (
            <div className="field">
              <label>Fragment tekstu wyodrębniony z pliku PDF</label>
              <div className="excerpt-box">{invoice.raw_excerpt}</div>
            </div>
          )}

          <div className="form-grid">
            <div className="field">
              <label htmlFor="inv-num">Numer faktury</label>
              <input
                id="inv-num"
                className="input mono"
                value={form.invoice_number}
                onChange={(e) => setForm({ ...form, invoice_number: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-nip">NIP sprzedawcy</label>
              <input
                id="inv-nip"
                className="input mono"
                value={form.vendor_nip}
                onChange={(e) => setForm({ ...form, vendor_nip: e.target.value })}
                placeholder="000-000-00-00"
              />
            </div>

            <div className="field full">
              <label htmlFor="inv-vendor">Sprzedawca (automatycznie powiązany z CRM)</label>
              <input
                id="inv-vendor"
                className="input"
                value={form.vendor_name}
                onChange={(e) => setForm({ ...form, vendor_name: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-issue">Data wystawienia</label>
              <input
                id="inv-issue"
                type="date"
                className="input"
                value={form.issue_date}
                onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-due">Termin płatności</label>
              <input
                id="inv-due"
                type="date"
                className="input"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-net">Kwota netto (PLN)</label>
              <input
                id="inv-net"
                type="number"
                step="0.01"
                className="input num"
                value={form.net_amount}
                onChange={(e) => recalcFromNet(e.target.value, form.vat_rate)}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-rate">Stawka VAT (%)</label>
              <select
                id="inv-rate"
                className="select"
                value={form.vat_rate}
                onChange={(e) => recalcFromNet(form.net_amount, e.target.value)}
              >
                <option value="23">23%</option>
                <option value="8">8%</option>
                <option value="5">5%</option>
                <option value="0">0% / zw.</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="inv-vat">Kwota VAT (PLN)</label>
              <input
                id="inv-vat"
                type="number"
                step="0.01"
                className="input num"
                value={form.vat_amount}
                onChange={(e) => setForm({ ...form, vat_amount: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-gross">Kwota brutto (PLN)</label>
              <input
                id="inv-gross"
                type="number"
                step="0.01"
                className="input num"
                style={{ fontWeight: 700 }}
                value={form.gross_amount}
                onChange={(e) => setForm({ ...form, gross_amount: e.target.value })}
              />
            </div>

            <div className="field">
              <label htmlFor="inv-cat">Kategoria kosztowa</label>
              <select
                id="inv-cat"
                className="select"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {INVOICE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="inv-status">Status księgowy</label>
              <select
                id="inv-status"
                className="select"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}
              >
                <option value="pending_review">Do weryfikacji</option>
                <option value="approved">Zatwierdzona</option>
                <option value="paid">Opłacona</option>
                <option value="overdue">Po terminie</option>
              </select>
            </div>

            <div className="field full">
              <label htmlFor="inv-notes">Notatki</label>
              <textarea
                id="inv-notes"
                rows={2}
                className="textarea"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Dodatkowe uwagi dla księgowości..."
              />
            </div>
          </div>
        </div>

        <div className="drawer-foot">
          <button
            type="button"
            className="btn btn-danger btn-sm"
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              await onDelete(invoice.id);
              setSaving(false);
              onClose();
            }}
          >
            <Trash2 size={15} />
            Usuń
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              className="btn"
              disabled={saving}
              onClick={() => handleSubmit()}
            >
              Zapisz zmiany
            </button>
            {invoice.status === "pending_review" && (
              <button
                type="button"
                className="btn btn-primary"
                disabled={saving}
                onClick={() => handleSubmit("approved")}
              >
                <CheckCircle2 size={15} />
                Zatwierdź do CRM
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
