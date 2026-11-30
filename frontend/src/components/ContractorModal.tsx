import { useState } from "react";
import { X } from "lucide-react";
import type { Contractor, ContractorType } from "../types";

interface ContractorModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (
    payload: Omit<Contractor, "id" | "created_at" | "invoice_count" | "total_gross" | "inquiry_count">,
  ) => Promise<void>;
}

export function ContractorModal({ open, onClose, onCreate }: ContractorModalProps) {
  const [name, setName] = useState("");
  const [nip, setNip] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [contractorType, setContractorType] = useState<ContractorType>("vendor");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    try {
      await onCreate({
        name: name.trim(),
        nip: nip.trim() || null,
        email: email.trim() || null,
        phone: phone.trim() || null,
        address: address.trim() || null,
        contractor_type: contractorType,
        notes: notes.trim() || null,
      });
      setName("");
      setNip("");
      setEmail("");
      setPhone("");
      setAddress("");
      setNotes("");
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="overlay centered" role="dialog" aria-modal="true" aria-label="Nowy kontrahent" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
        <div className="drawer-head">
          <strong>Nowy kontrahent w CRM</strong>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Zamknij">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="con-name">Nazwa firmy *</label>
              <input
                id="con-name"
                required
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="np. TechNova Sp. z o.o."
              />
            </div>

            <div className="field">
              <label htmlFor="con-nip">NIP</label>
              <input
                id="con-nip"
                className="input mono"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                placeholder="525-000-00-00"
              />
            </div>

            <div className="field">
              <label htmlFor="con-type">Relacja</label>
              <select
                id="con-type"
                className="select"
                value={contractorType}
                onChange={(e) => setContractorType(e.target.value as ContractorType)}
              >
                <option value="vendor">Dostawca</option>
                <option value="client">Klient</option>
                <option value="both">Dostawca i klient</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="con-email">E-mail</label>
              <input
                id="con-email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="con-phone">Telefon</label>
              <input
                id="con-phone"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="field full">
              <label htmlFor="con-addr">Adres</label>
              <input
                id="con-addr"
                className="input"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </div>

            <div className="field full">
              <label htmlFor="con-notes">Notatki</label>
              <textarea
                id="con-notes"
                rows={2}
                className="textarea"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="drawer-foot">
          <button type="button" className="btn" onClick={onClose}>
            Anuluj
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            Zapisz kontrahenta
          </button>
        </div>
      </form>
    </div>
  );
}
