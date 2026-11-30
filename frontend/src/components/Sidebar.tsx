import {
  BriefcaseBusiness,
  Building2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Workflow,
} from "lucide-react";
import type { ActiveTab } from "../types";

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  pendingCount: number;
  activeInquiriesCount: number;
  isDemoMode: boolean;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  pendingCount,
  activeInquiriesCount,
  isDemoMode,
}: SidebarProps) {
  const items: Array<{
    id: ActiveTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
  }> = [
    { id: "dashboard", label: "Przegląd", icon: LayoutDashboard },
    { id: "invoices", label: "Faktury PDF", icon: FileText, badge: pendingCount },
    { id: "inquiries", label: "Zapytania CRM", icon: BriefcaseBusiness, badge: activeInquiriesCount },
    { id: "contractors", label: "Kontrahenci", icon: Building2 },
    { id: "automation", label: "Automatyzacja i eksport", icon: Workflow },
  ];

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">
          <FileSpreadsheet size={18} />
        </div>
        <div>
          <div className="brand-name">FakturaFlow</div>
          <div className="brand-sub">Faktury PDF i CRM</div>
        </div>
      </div>

      <nav className="nav-list" aria-label="Nawigacja główna">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${isActive ? "active" : ""}`}
              onClick={() => onSelectTab(item.id)}
            >
              <span className="nav-item-left">
                <Icon size={17} strokeWidth={1.8} />
                <span>{item.label}</span>
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span className="nav-badge num">{item.badge}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="mode-pill">
          <span className={`mode-dot ${isDemoMode ? "demo" : ""}`} />
          <span>
            {isDemoMode
              ? "Live Demo (lokalna baza w przeglądarce)"
              : "Połączono z FastAPI + PostgreSQL"}
          </span>
        </div>
      </div>
    </aside>
  );
}
