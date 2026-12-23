import {
  Activity,
  AlertTriangle,
  LayoutDashboard,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  X,
} from "lucide-react";
import { Tooltip } from "./Tooltip";

export type NavTab = "dashboard" | "alerts" | "assistant" | "observability";

interface SidebarProps {
  active: NavTab;
  onSelect: (tab: NavTab) => void;
  alertCount: number;
  highAlertCount: number;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: NavTab;
  label: string;
  tip: string;
  icon: typeof LayoutDashboard;
}> = [
  {
    id: "dashboard",
    label: "Dashboard",
    tip: "Charts, patrol replay, and searchable timeline.",
    icon: LayoutDashboard,
  },
  {
    id: "alerts",
    label: "Alerts & Objects",
    tip: "Security alerts, tracked people/vehicles, and accuracy scores.",
    icon: AlertTriangle,
  },
  {
    id: "assistant",
    label: "Ask AI",
    tip: "Upload video, load demo data, test custom events, and chat with trace inspection.",
    icon: MessageSquare,
  },
  {
    id: "observability",
    label: "LLM Telemetry",
    tip: "Input/output tokens, latency charts, and full AI call traces.",
    icon: Activity,
  },
];

export function Sidebar({
  active,
  onSelect,
  alertCount,
  highAlertCount,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const renderNav = (isCollapsed: boolean, isMobile = false) => (
    <div className="flex h-full flex-col border-r border-slate-200/90 bg-white text-slate-700 select-none">
      {/* Brand header with top collapse/expand icon */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-100 transition-all duration-200 ${
          isCollapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        {!isCollapsed && (
          <div className="flex min-w-0 items-center gap-3 overflow-hidden">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
              <Shield className="h-[18px] w-[18px]" />
            </div>
            <div className="min-w-0 truncate animate-fade-in">
              <div className="text-[15px] font-bold tracking-tight text-slate-900">SkySentinel</div>
              <div className="text-[11px] font-medium text-slate-400">Drone Security AI</div>
            </div>
          </div>
        )}

        {isMobile ? (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <Tooltip text={isCollapsed ? "Expand" : "Collapse"} side={isCollapsed ? "right" : "bottom"}>
            <button
              onClick={onToggleCollapse}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label={isCollapsed ? "Expand menu" : "Collapse menu"}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              ) : (
                <PanelLeftClose className="h-[18px] w-[18px]" />
              )}
            </button>
          </Tooltip>
        )}
      </div>

      {/* Clean 4-item menu */}
      <nav className="smooth-scroll flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = active === item.id;
          const btn = (
            <button
              onClick={() => {
                onSelect(item.id);
                onCloseMobile();
              }}
              className={`group relative flex w-full items-center rounded-xl transition-all duration-150 ${
                isCollapsed ? "justify-center p-2.5" : "justify-between px-3.5 py-2.5"
              } ${
                isActive
                  ? "bg-sky-50 font-semibold text-sky-700"
                  : "font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <span className="flex items-center gap-3 overflow-hidden">
                <Icon
                  className={`h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive ? "text-sky-600" : "text-slate-400 group-hover:text-slate-600"
                  }`}
                />
                {!isCollapsed && <span className="truncate text-[13.5px]">{item.label}</span>}
              </span>

              {item.id === "alerts" &&
                alertCount > 0 &&
                (isCollapsed ? (
                  <span
                    className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${
                      highAlertCount > 0 ? "bg-rose-500" : "bg-amber-400"
                    }`}
                  />
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                      highAlertCount > 0 ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {alertCount}
                  </span>
                ))}
            </button>
          );

          return (
            <div key={item.id}>
              {isCollapsed ? (
                <Tooltip text={`${item.label} — ${item.tip}`} side="right" className="w-full">
                  {btn}
                </Tooltip>
              ) : (
                btn
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 ease-out lg:block ${
          collapsed ? "w-[76px]" : "w-60"
        }`}
      >
        {renderNav(collapsed, false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/30 backdrop-blur-[1px] animate-fade-in"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-xl animate-page-in">
            {renderNav(false, true)}
          </aside>
        </div>
      )}
    </>
  );
}
