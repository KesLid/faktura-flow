import { useState } from "react";
import { X } from "lucide-react";
import type { Inquiry, InquirySource, InquiryStage } from "../types";
import { INQUIRY_STAGES } from "../utils/format";

interface InquiryModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (payload: Omit<Inquiry, "id" | "created_at" | "updated_at">) => Promise<void>;
}

export function InquiryModal({ open, onClose, onCreate }: InquiryModalProps) {
  const [title, setTitle] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [source, setSource] = useState<InquirySource>("email");
  const [stage, setStage] = useState<InquiryStage>("new");
  const [estimatedValue, setEstimatedValue] = useState("3500");
  const [deadline, setDeadline] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !clientName.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        client_name: clientName.trim(),
        client_email: clientEmail.trim() || null,
        client_phone: clientPhone.trim() || null,
        source,
        stage,
        estimated_value: Number.parseFloat(estimatedValue) || 0,
        currency: "PLN",
        deadline: deadline || null,
        notes: notes.trim() || null,
        contractor_id: null,
      });
      setTitle("");
      setClientName("");
      setClientEmail("");
      setClientPhone("");
      setNotes("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="overlay centered" role="dialog" aria-modal="true" aria-label="Nowe zapytanie CRM" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="drawer-head">
          <strong>Nowe zapytanie ofertowe</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Zamknij">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="inq-title">Temat zapytania *</label>
              <input
                id="inq-title"
                required
                className="input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="np. Automatyzacja odczytu faktur z poczty"
              />
            </div>

            <div className="field full">
              <label htmlFor="inq-client">Nazwa firmy / klienta *</label>
              <input
                id="inq-client"
                required
                className="input"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="np. Biuro Projektowe Nord Sp. z o.o."
              />
            </div>

            <div className="field">
              <label htmlFor="inq-email">E-mail</label>
              <input
                id="inq-email"
                type="email"
                className="input"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="kontakt@firma.pl"
              />
            </div>

            <div className="field">
              <label htmlFor="inq-phone">Telefon</label>
              <input
                id="inq-phone"
                className="input"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+48 600 000 000"
              />
            </div>

            <div className="field">
              <label htmlFor="inq-val">Szacowana wartość (PLN)</label>
              <input
                id="inq-val"
                type="number"
                step="100"
                className="input num"
                value={estimatedValue}
                onChange={(e) => setEstimatedValue(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="inq-deadline">Termin odpowiedzi</label>
              <input
                id="inq-deadline"
                type="date"
                className="input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="inq-source">Źródło</label>
              <select
                id="inq-source"
                className="select"
                value={source}
                onChange={(e) => setSource(e.target.value as InquirySource)}
              >
                <option value="email">Poczta e-mail</option>
                <option value="form">Formularz WWW</option>
                <option value="phone">Telefon</option>
                <option value="referral">Polecenie</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="inq-stage">Etap</label>
              <select
                id="inq-stage"
                className="select"
                value={stage}
                onChange={(e) => setStage(e.target.value as InquiryStage)}
              >
                {INQUIRY_STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="field full">
              <label htmlFor="inq-notes">Notatki</label>
              <textarea
                id="inq-notes"
                rows={3}
                className="textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Zakres prac, liczba dokumentów, termin prezentacji demo..."
              />
            </div>
          </div>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn" onClick={onClose}>
            Anuluj
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            Dodaj zapytanie
          </button>
        </div>
      </form>
    </div>
  );
}
