import { createInitialDemoState, DEMO_INCOMING_EMAILS } from "../data/demoData";
import type {
  AutomationStatus,
  Contractor,
  DashboardSummary,
  ImapSyncResponse,
  Inquiry,
  Invoice,
  SyncLog,
} from "../types";
import { downloadBlobResponse, exportDemoCsv, exportDemoExcelWorkbook } from "./exportService";
import { parsePdfFileInBrowser } from "./pdfClientParser";

const STORAGE_KEY = "fakturaflow_demo_state_v1";
const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ?? "";
export const IS_DEMO_MODE =
  import.meta.env.VITE_DEMO_MODE === "true" || !API_URL;

interface DemoStore {
  contractors: Contractor[];
  invoices: Invoice[];
  inquiries: Inquiry[];
  syncLogs: SyncLog[];
}

function loadDemoStore(): DemoStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoStore;
  } catch {
    // ignore storage errors
  }
  const initial = createInitialDemoState();
  saveDemoStore(initial);
  return initial;
}

function saveDemoStore(store: DemoStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

function recomputeContractors(store: DemoStore): Contractor[] {
  return store.contractors.map((c) => {
    const invs = store.invoices.filter((i) => i.contractor_id === c.id);
    const inqs = store.inquiries.filter((q) => q.contractor_id === c.id);
    return {
      ...c,
      invoice_count: invs.length,
      total_gross: Number(invs.reduce((acc, i) => acc + i.gross_amount, 0).toFixed(2)),
      inquiry_count: inqs.length,
    };
  });
}

function upsertDemoContractor(
  store: DemoStore,
  name: string,
  nip: string | null,
  email: string | null,
  type: "vendor" | "client" | "both",
): number {
  const existing = store.contractors.find(
    (c) => (nip && c.nip === nip) || c.name.toLowerCase() === name.toLowerCase(),
  );
  if (existing) return existing.id;
  const nextId = Math.max(0, ...store.contractors.map((c) => c.id)) + 1;
  store.contractors.push({
    id: nextId,
    name,
    nip,
    email,
    phone: null,
    address: null,
    contractor_type: type,
    notes: "Dodano automatycznie przez FakturaFlow.",
    created_at: new Date().toISOString(),
    invoice_count: 0,
    total_gross: 0,
    inquiry_count: 0,
  });
  return nextId;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(body.detail || `Błąd serwera (${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export const api = {
  isDemoMode: IS_DEMO_MODE,

  resetDemoData(): void {
    const initial = createInitialDemoState();
    saveDemoStore(initial);
  },

  async getDashboardSummary(): Promise<DashboardSummary> {
    if (!IS_DEMO_MODE) return apiFetch<DashboardSummary>("/api/dashboard/summary");

    const store = loadDemoStore();
    const monthly_gross_total = Number(
      store.invoices.reduce((sum, i) => sum + i.gross_amount, 0).toFixed(2),
    );
    const monthly_net_total = Number(
      store.invoices.reduce((sum, i) => sum + i.net_amount, 0).toFixed(2),
    );
    const activeStages = new Set(["new", "quoting", "offer_sent"]);
    const activeInquiries = store.inquiries.filter((q) => activeStages.has(q.stage));
    const pipeline_value = Number(
      activeInquiries.reduce((sum, q) => sum + q.estimated_value, 0).toFixed(2),
    );
    const won_value = Number(
      store.inquiries
        .filter((q) => q.stage === "won")
        .reduce((sum, q) => sum + q.estimated_value, 0)
        .toFixed(2),
    );

    const catTotals = new Map<string, number>();
    for (const inv of store.invoices) {
      catTotals.set(inv.category, Number(((catTotals.get(inv.category) ?? 0) + inv.gross_amount).toFixed(2)));
    }
    const category_breakdown = Array.from(catTotals.entries())
      .map(([category, total]) => ({ category, total }))
      .sort((a, b) => b.total - a.total);

    return {
      total_invoices: store.invoices.length,
      pending_review_count: store.invoices.filter((i) => i.status === "pending_review").length,
      overdue_count: store.invoices.filter((i) => i.status === "overdue").length,
      monthly_gross_total,
      monthly_net_total,
      active_inquiries_count: activeInquiries.length,
      pipeline_value,
      won_value,
      contractors_count: store.contractors.length,
      last_sync_at: store.syncLogs[0]?.created_at ?? null,
      category_breakdown,
    };
  },

  async listInvoices(params?: { status?: string; search?: string }): Promise<Invoice[]> {
    if (!IS_DEMO_MODE) {
      const qs = new URLSearchParams();
      if (params?.status && params.status !== "all") qs.set("status", params.status);
      if (params?.search) qs.set("search", params.search);
      return apiFetch<Invoice[]>(`/api/invoices${qs.toString() ? `?${qs}` : ""}`);
    }

    const store = loadDemoStore();
    return store.invoices
      .filter((inv) => {
        if (params?.status && params.status !== "all" && inv.status !== params.status) return false;
        if (params?.search) {
          const q = params.search.toLowerCase();
          return (
            inv.invoice_number.toLowerCase().includes(q) ||
            inv.vendor_name.toLowerCase().includes(q) ||
            (inv.vendor_nip ?? "").toLowerCase().includes(q) ||
            inv.category.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.issue_date.localeCompare(a.issue_date) || b.id - a.id);
  },

  async uploadInvoicePdf(file: File): Promise<Invoice> {
    if (!IS_DEMO_MODE) {
      const form = new FormData();
      form.append("file", file);
      return apiFetch<Invoice>("/api/invoices/upload-pdf", { method: "POST", body: form });
    }

    const store = loadDemoStore();
    const parsed = await parsePdfFileInBrowser(file);
    const contractorId = upsertDemoContractor(store, parsed.vendor_name, parsed.vendor_nip, null, "vendor");
    const nextId = Math.max(0, ...store.invoices.map((i) => i.id)) + 1;
    const created: Invoice = {
      id: nextId,
      ...parsed,
      status: "pending_review",
      source: "upload",
      source_email: null,
      file_name: file.name,
      notes: "Wyodrębniono automatycznie z przesłanego pliku PDF.",
      contractor_id: contractorId,
      created_at: new Date().toISOString(),
    };
    store.invoices.unshift(created);
    saveDemoStore(store);
    return created;
  },

  async syncEmailInvoices(): Promise<ImapSyncResponse> {
    if (!IS_DEMO_MODE) {
      return apiFetch<ImapSyncResponse>("/api/invoices/sync-email", { method: "POST" });
    }

    const store = loadDemoStore();
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400 * 1000).toISOString().slice(0, 10);

    const nextSample = DEMO_INCOMING_EMAILS.find(
      (s) => !store.invoices.some((i) => i.invoice_number === s.invoiceNumber),
    );

    const nextId = Math.max(0, ...store.invoices.map((i) => i.id)) + 1;
    let newInvoice: Invoice;

    if (nextSample) {
      const contractorId = upsertDemoContractor(
        store,
        nextSample.vendorName,
        nextSample.vendorNip,
        nextSample.sender,
        "vendor",
      );
      newInvoice = {
        id: nextId,
        invoice_number: nextSample.invoiceNumber,
        vendor_name: nextSample.vendorName,
        vendor_nip: nextSample.vendorNip,
        issue_date: today,
        due_date: due,
        net_amount: nextSample.netAmount,
        vat_rate: nextSample.vatRate,
        vat_amount: nextSample.vatAmount,
        gross_amount: nextSample.grossAmount,
        currency: "PLN",
        category: nextSample.category,
        status: "pending_review",
        source: "email",
        source_email: nextSample.sender,
        file_name: nextSample.fileName,
        extraction_confidence: 0.96,
        raw_excerpt: nextSample.rawExcerpt,
        notes: "Pobrano automatycznie podczas synchronizacji poczty IMAP.",
        contractor_id: contractorId,
        created_at: new Date().toISOString(),
      };
    } else {
      const seq = store.invoices.length + 120;
      const invNo = `FV/2026/11/${String(seq).padStart(4, "0")}`;
      const contractorId = upsertDemoContractor(
        store,
        "NetCom Fiber Biznes Sp. z o.o.",
        "522-301-44-18",
        "faktury@netcomfiber.pl",
        "vendor",
      );
      newInvoice = {
        id: nextId,
        invoice_number: invNo,
        vendor_name: "NetCom Fiber Biznes Sp. z o.o.",
        vendor_nip: "522-301-44-18",
        issue_date: today,
        due_date: due,
        net_amount: 540,
        vat_rate: 23,
        vat_amount: 124.2,
        gross_amount: 664.2,
        currency: "PLN",
        category: "Biuro i media",
        status: "pending_review",
        source: "email",
        source_email: "faktury@netcomfiber.pl",
        file_name: `${invNo.replace(/\//g, "_")}_NetCom.pdf`,
        extraction_confidence: 0.95,
        raw_excerpt: `Faktura VAT nr ${invNo} | Łącze światłowodowe 1 Gb/s dla biura | Razem brutto: 664,20 PLN`,
        notes: "Pobrano automatycznie podczas synchronizacji poczty IMAP.",
        contractor_id: contractorId,
        created_at: new Date().toISOString(),
      };
    }

    store.invoices.unshift(newInvoice);
    const logId = Math.max(0, ...store.syncLogs.map((l) => l.id)) + 1;
    const message = `Pobrano 1 nową fakturę PDF (${newInvoice.invoice_number}) ze skrzynki pocztowej i wyodrębniono dane.`;
    store.syncLogs.unshift({
      id: logId,
      sync_type: "imap",
      status: "success",
      items_processed: 1,
      message,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(store);

    return {
      mode: "demo_inbox",
      imported_count: 1,
      invoices: [newInvoice],
      message,
    };
  },

  async updateInvoice(id: number, patch: Partial<Invoice>): Promise<Invoice> {
    if (!IS_DEMO_MODE) {
      return apiFetch<Invoice>(`/api/invoices/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
    }

    const store = loadDemoStore();
    const idx = store.invoices.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error("Nie znaleziono faktury.");
    const updated = { ...store.invoices[idx], ...patch };
    updated.contractor_id = upsertDemoContractor(
      store,
      updated.vendor_name,
      updated.vendor_nip,
      updated.source_email,
      "vendor",
    );
    store.invoices[idx] = updated;
    saveDemoStore(store);
    return updated;
  },

  async deleteInvoice(id: number): Promise<void> {
    if (!IS_DEMO_MODE) {
      await apiFetch<void>(`/api/invoices/${id}`, { method: "DELETE" });
      return;
    }
    const store = loadDemoStore();
    store.invoices = store.invoices.filter((i) => i.id !== id);
    saveDemoStore(store);
  },

  async listInquiries(params?: { stage?: string; search?: string }): Promise<Inquiry[]> {
    if (!IS_DEMO_MODE) {
      const qs = new URLSearchParams();
      if (params?.stage && params.stage !== "all") qs.set("stage", params.stage);
      if (params?.search) qs.set("search", params.search);
      return apiFetch<Inquiry[]>(`/api/inquiries${qs.toString() ? `?${qs}` : ""}`);
    }

    const store = loadDemoStore();
    return store.inquiries.filter((q) => {
      if (params?.stage && params.stage !== "all" && q.stage !== params.stage) return false;
      if (params?.search) {
        const s = params.search.toLowerCase();
        return (
          q.title.toLowerCase().includes(s) ||
          q.client_name.toLowerCase().includes(s) ||
          (q.notes ?? "").toLowerCase().includes(s)
        );
      }
      return true;
    });
  },

  async createInquiry(payload: Omit<Inquiry, "id" | "created_at" | "updated_at">): Promise<Inquiry> {
    if (!IS_DEMO_MODE) {
      return apiFetch<Inquiry>("/api/inquiries", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    const store = loadDemoStore();
    const contractorId =
      payload.contractor_id ??
      upsertDemoContractor(store, payload.client_name, null, payload.client_email, "client");
    const nextId = Math.max(0, ...store.inquiries.map((q) => q.id)) + 1;
    const now = new Date().toISOString();
    const created: Inquiry = {
      ...payload,
      id: nextId,
      contractor_id: contractorId,
      created_at: now,
      updated_at: now,
    };
    store.inquiries.unshift(created);
    saveDemoStore(store);
    return created;
  },

  async updateInquiry(id: number, patch: Partial<Inquiry>): Promise<Inquiry> {
    if (!IS_DEMO_MODE) {
      return apiFetch<Inquiry>(`/api/inquiries/${id}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
    }

    const store = loadDemoStore();
    const idx = store.inquiries.findIndex((q) => q.id === id);
    if (idx === -1) throw new Error("Nie znaleziono zapytania.");
    store.inquiries[idx] = {
      ...store.inquiries[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    saveDemoStore(store);
    return store.inquiries[idx];
  },

  async deleteInquiry(id: number): Promise<void> {
    if (!IS_DEMO_MODE) {
      await apiFetch<void>(`/api/inquiries/${id}`, { method: "DELETE" });
      return;
    }
    const store = loadDemoStore();
    store.inquiries = store.inquiries.filter((q) => q.id !== id);
    saveDemoStore(store);
  },

  async listContractors(search?: string): Promise<Contractor[]> {
    if (!IS_DEMO_MODE) {
      const qs = search ? `?search=${encodeURIComponent(search)}` : "";
      return apiFetch<Contractor[]>(`/api/contractors${qs}`);
    }

    const store = loadDemoStore();
    const enriched = recomputeContractors(store);
    if (!search) return enriched.sort((a, b) => a.name.localeCompare(b.name, "pl"));
    const q = search.toLowerCase();
    return enriched.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.nip ?? "").toLowerCase().includes(q) ||
        (c.email ?? "").toLowerCase().includes(q),
    );
  },

  async createContractor(
    payload: Omit<Contractor, "id" | "created_at" | "invoice_count" | "total_gross" | "inquiry_count">,
  ): Promise<Contractor> {
    if (!IS_DEMO_MODE) {
      return apiFetch<Contractor>("/api/contractors", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }

    const store = loadDemoStore();
    const nextId = Math.max(0, ...store.contractors.map((c) => c.id)) + 1;
    const created: Contractor = {
      ...payload,
      id: nextId,
      created_at: new Date().toISOString(),
      invoice_count: 0,
      total_gross: 0,
      inquiry_count: 0,
    };
    store.contractors.push(created);
    saveDemoStore(store);
    return created;
  },

  async deleteContractor(id: number): Promise<void> {
    if (!IS_DEMO_MODE) {
      await apiFetch<void>(`/api/contractors/${id}`, { method: "DELETE" });
      return;
    }
    const store = loadDemoStore();
    store.contractors = store.contractors.filter((c) => c.id !== id);
    saveDemoStore(store);
  },

  async getAutomationStatus(): Promise<AutomationStatus> {
    if (!IS_DEMO_MODE) return apiFetch<AutomationStatus>("/api/automation/status");

    const store = loadDemoStore();
    return {
      imap_configured: false,
      imap_host: "tryb Live Demo (skrzynka symulowana w przeglądarce)",
      imap_folder: "INBOX",
      imap_subject_filter: "faktura",
      sheets_webhook_configured: false,
      database_dialect: "localStorage (w produkcji: PostgreSQL 16 + FastAPI)",
      recent_logs: store.syncLogs.slice(0, 12),
    };
  },

  async exportExcel(): Promise<void> {
    if (!IS_DEMO_MODE) {
      const res = await fetch(`${API_URL}/api/automation/export/xlsx`);
      if (!res.ok) throw new Error("Nie udało się wygenerować pliku Excel.");
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      downloadBlobResponse(blob, `fakturaflow_raport_${today}.xlsx`);
      return;
    }

    const store = loadDemoStore();
    exportDemoExcelWorkbook(store.invoices, store.inquiries, recomputeContractors(store));
    const logId = Math.max(0, ...store.syncLogs.map((l) => l.id)) + 1;
    store.syncLogs.unshift({
      id: logId,
      sync_type: "xlsx_export",
      status: "success",
      items_processed: store.invoices.length,
      message: `Wygenerowano skoroszyt Excel (.xlsx) z ${store.invoices.length} fakturami i ${store.inquiries.length} zapytaniami.`,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(store);
  },

  async exportCsv(): Promise<void> {
    if (!IS_DEMO_MODE) {
      const res = await fetch(`${API_URL}/api/automation/export/csv`);
      if (!res.ok) throw new Error("Nie udało się wygenerować pliku CSV.");
      const blob = await res.blob();
      const today = new Date().toISOString().slice(0, 10);
      downloadBlobResponse(blob, `fakturaflow_faktury_${today}.csv`);
      return;
    }

    const store = loadDemoStore();
    exportDemoCsv(store.invoices);
  },

  async syncGoogleSheets(): Promise<{ status: string; rows_synced: number; message: string }> {
    if (!IS_DEMO_MODE) {
      return apiFetch("/api/automation/sync-sheets", { method: "POST" });
    }

    const store = loadDemoStore();
    const msg = `Zsynchronizowano ${store.invoices.length} faktur do arkusza (w trybie serwerowym wysyłane przez SHEETS_WEBHOOK_URL).`;
    const logId = Math.max(0, ...store.syncLogs.map((l) => l.id)) + 1;
    store.syncLogs.unshift({
      id: logId,
      sync_type: "sheets_export",
      status: "success",
      items_processed: store.invoices.length,
      message: msg,
      created_at: new Date().toISOString(),
    });
    saveDemoStore(store);
    return { status: "simulated", rows_synced: store.invoices.length, message: msg };
  },
};
