import { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, RefreshCw } from "lucide-react";
import { ContractorModal } from "./components/ContractorModal";
import { InquiryModal } from "./components/InquiryModal";
import { InvoiceDrawer } from "./components/InvoiceDrawer";
import { Sidebar } from "./components/Sidebar";
import { AutomationPage } from "./pages/AutomationPage";
import { ContractorsPage } from "./pages/ContractorsPage";
import { DashboardPage } from "./pages/DashboardPage";
import { InquiriesPage } from "./pages/InquiriesPage";
import { InvoicesPage } from "./pages/InvoicesPage";
import { api } from "./services/api";
import type {
  ActiveTab,
  AutomationStatus,
  Contractor,
  DashboardSummary,
  Inquiry,
  InquiryStage,
  Invoice,
} from "./types";

const TAB_TITLES: Record<ActiveTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Przegląd operacyjny",
    subtitle: "Podsumowanie faktur PDF z poczty, kosztów oraz aktywnych zapytań ofertowych",
  },
  invoices: {
    title: "Faktury PDF",
    subtitle: "Automatyczne pobieranie z poczty IMAP, odczyt pól i zatwierdzanie do CRM",
  },
  inquiries: {
    title: "Zapytania ofertowe (CRM)",
    subtitle: "Śledzenie leadów, wycen i terminów odpowiedzi dla klientów małej firmy",
  },
  contractors: {
    title: "Baza kontrahentów",
    subtitle: "Dostawcy i klienci automatycznie wiązani z fakturami PDF i zapytaniami",
  },
  automation: {
    title: "Automatyzacja i eksport arkuszy",
    subtitle: "Konfiguracja skrzynki IMAP, eksport Excel (.xlsx) / CSV oraz dziennik zdarzeń",
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("dashboard");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [contractors, setContractors] = useState<Contractor[]>([]);
  const [automationStatus, setAutomationStatus] = useState<AutomationStatus | null>(null);

  const [selectedInvoice, setSelectedInvoice] = useState<Invoice | null>(null);
  const [inquiryModalOpen, setInquiryModalOpen] = useState(false);
  const [contractorModalOpen, setContractorModalOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState<{ text: string; isError?: boolean } | null>(null);

  const notify = useCallback((text: string, isError = false) => {
    setToast({ text, isError });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refreshAll = useCallback(async () => {
    try {
      const [sum, invs, inqs, cons, auto] = await Promise.all([
        api.getDashboardSummary(),
        api.listInvoices(),
        api.listInquiries(),
        api.listContractors(),
        api.getAutomationStatus(),
      ]);
      setSummary(sum);
      setInvoices(invs);
      setInquiries(inqs);
      setContractors(cons);
      setAutomationStatus(auto);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Nie udało się pobrać danych.", true);
    }
  }, [notify]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const handleSyncEmail = async () => {
    setSyncing(true);
    try {
      const res = await api.syncEmailInvoices();
      await refreshAll();
      notify(res.message);
      if (res.invoices[0]) {
        setSelectedInvoice(res.invoices[0]);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : "Błąd synchronizacji poczty.", true);
    } finally {
      setSyncing(false);
    }
  };

  const handleUploadPdf = async (file: File) => {
    try {
      const created = await api.uploadInvoicePdf(file);
      await refreshAll();
      setSelectedInvoice(created);
      notify(`Wyodrębniono dane z pliku ${file.name}. Sprawdź i zatwierdź fakturę.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Nie udało się przetworzyć pliku PDF.", true);
    }
  };

  const handleSaveInvoice = async (id: number, patch: Partial<Invoice>) => {
    await api.updateInvoice(id, patch);
    await refreshAll();
    notify(patch.status === "approved" ? "Faktura zatwierdzona i zapisana w CRM." : "Zapisano zmiany w fakturze.");
  };

  const handleDeleteInvoice = async (id: number) => {
    await api.deleteInvoice(id);
    await refreshAll();
    notify("Usunięto fakturę.");
  };

  const handleCreateInquiry = async (payload: Omit<Inquiry, "id" | "created_at" | "updated_at">) => {
    await api.createInquiry(payload);
    await refreshAll();
    notify("Dodano nowe zapytanie do CRM.");
  };

  const handleUpdateInquiryStage = async (id: number, stage: InquiryStage) => {
    await api.updateInquiry(id, { stage });
    await refreshAll();
    notify("Zaktualizowano etap zapytania.");
  };

  const handleDeleteInquiry = async (id: number) => {
    await api.deleteInquiry(id);
    await refreshAll();
    notify("Usunięto zapytanie.");
  };

  const handleCreateContractor = async (
    payload: Omit<Contractor, "id" | "created_at" | "invoice_count" | "total_gross" | "inquiry_count">,
  ) => {
    await api.createContractor(payload);
    await refreshAll();
    notify("Dodano nowego kontrahenta do bazy CRM.");
  };

  const handleDeleteContractor = async (id: number) => {
    await api.deleteContractor(id);
    await refreshAll();
    notify("Usunięto kontrahenta.");
  };

  const handleExportExcel = async () => {
    try {
      await api.exportExcel();
      await refreshAll();
      notify("Pobrano skoroszyt Excel (.xlsx) z fakturami, zapytaniami i kontrahentami.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Błąd eksportu Excel.", true);
    }
  };

  const handleExportCsv = async () => {
    try {
      await api.exportCsv();
      notify("Pobrano zestawienie faktur w formacie CSV.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Błąd eksportu CSV.", true);
    }
  };

  const handleSyncSheets = async () => {
    try {
      const res = await api.syncGoogleSheets();
      await refreshAll();
      notify(res.message);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Błąd wysyłki do arkusza.", true);
    }
  };

  const handleResetDemo = () => {
    api.resetDemoData();
    void refreshAll();
    notify("Przywrócono początkowy zestaw danych demonstracyjnych.");
  };

  const tabMeta = TAB_TITLES[activeTab];

  return (
    <div className="app-shell">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        pendingCount={summary?.pending_review_count ?? 0}
        activeInquiriesCount={summary?.active_inquiries_count ?? 0}
        isDemoMode={api.isDemoMode}
      />

      <div className="main-area">
        {api.isDemoMode && (
          <div className="demo-banner">
            <span>
              <strong>Interaktywne Live Demo</strong> — działa w pełni w Twojej przeglądarce (bez zewnętrznego serwera).
              Możesz pobierać przykładowe faktury z poczty, wgrywać pliki PDF, zarządzać CRM i pobierać realne arkusze Excel (.xlsx).
            </span>
            <button type="button" className="btn btn-sm" onClick={handleResetDemo}>
              Resetuj dane demo
            </button>
          </div>
        )}

        <header className="topbar">
          <div>
            <h1 className="page-heading">{tabMeta.title}</h1>
            <p className="page-subtitle">{tabMeta.subtitle}</p>
          </div>

          <div className="topbar-actions">
            <button type="button" className="btn" onClick={handleExportExcel}>
              <FileSpreadsheet size={15} />
              Eksportuj Excel
            </button>
            <button type="button" className="btn btn-primary" onClick={handleSyncEmail} disabled={syncing}>
              <RefreshCw size={15} />
              {syncing ? "Synchronizowanie..." : "Pobierz z poczty"}
            </button>
          </div>
        </header>

        <main className="content-wrap">
          {activeTab === "dashboard" && (
            <DashboardPage
              summary={summary}
              invoices={invoices}
              inquiries={inquiries}
              syncing={syncing}
              onSyncEmail={handleSyncEmail}
              onSelectInvoice={setSelectedInvoice}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === "invoices" && (
            <InvoicesPage
              invoices={invoices}
              onUploadPdf={handleUploadPdf}
              onSelectInvoice={setSelectedInvoice}
              onExportExcel={handleExportExcel}
              onExportCsv={handleExportCsv}
            />
          )}

          {activeTab === "inquiries" && (
            <InquiriesPage
              inquiries={inquiries}
              onOpenNew={() => setInquiryModalOpen(true)}
              onUpdateStage={handleUpdateInquiryStage}
              onDelete={handleDeleteInquiry}
            />
          )}

          {activeTab === "contractors" && (
            <ContractorsPage
              contractors={contractors}
              onOpenNew={() => setContractorModalOpen(true)}
              onDelete={handleDeleteContractor}
            />
          )}

          {activeTab === "automation" && (
            <AutomationPage
              status={automationStatus}
              isDemoMode={api.isDemoMode}
              syncing={syncing}
              onSyncEmail={handleSyncEmail}
              onExportExcel={handleExportExcel}
              onExportCsv={handleExportCsv}
              onSyncSheets={handleSyncSheets}
              onResetDemo={handleResetDemo}
            />
          )}
        </main>
      </div>

      <InvoiceDrawer
        invoice={selectedInvoice}
        onClose={() => setSelectedInvoice(null)}
        onSave={handleSaveInvoice}
        onDelete={handleDeleteInvoice}
      />

      <InquiryModal
        open={inquiryModalOpen}
        onClose={() => setInquiryModalOpen(false)}
        onCreate={handleCreateInquiry}
      />

      <ContractorModal
        open={contractorModalOpen}
        onClose={() => setContractorModalOpen(false)}
        onCreate={handleCreateContractor}
      />

      {toast && (
        <div className={`toast ${toast.isError ? "error" : ""}`} role="status" aria-live="polite">
          {toast.text}
        </div>
      )}
    </div>
  );
}
export default App;
