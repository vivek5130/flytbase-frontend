import {
  AlertTriangle,
  BarChart3,
  Clock,
  FlaskConical,
  Home,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Shield,
  Users,
  X,
} from "lucide-react";
import { Tooltip } from "./Tooltip";

export type NavTab =
  | "overview"
  | "replay"
  | "timeline"
  | "entities"
  | "alerts"
  | "assistant"
  | "try-event"
  | "evaluation";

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

const NAV_GROUPS: Array<{
  title: string;
  items: Array<{ id: NavTab; label: string; tip: string; icon: typeof Home }>;
}> = [
  {
    title: "Patrol",
    items: [
      { id: "overview", label: "Overview", tip: "Start here — see charts, load a demo, or upload video.", icon: Home },
      { id: "replay", label: "Watch Replay", tip: "Play frames step-by-step with the flight map.", icon: Play },
      { id: "timeline", label: "Timeline", tip: "Browse and filter snapshots by object or zone.", icon: Clock },
    ],
  },
  {
    title: "Insights",
    items: [
      { id: "alerts", label: "Alerts", tip: "Flagged events with clear reasons & actions.", icon: AlertTriangle },
      { id: "entities", label: "Tracked Objects", tip: "Vehicles & people seen across frames.", icon: Users },
      { id: "assistant", label: "Ask AI", tip: "Ask plain-English questions about this patrol.", icon: MessageSquare },
    ],
  },
  {
    title: "Lab",
    items: [
      { id: "try-event", label: "Test an Event", tip: "Type a custom event to test safety rules.", icon: FlaskConical },
      { id: "evaluation", label: "Accuracy", tip: "See real benchmark test scores.", icon: BarChart3 },
    ],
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
      {/* Brand header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-100 transition-all duration-200 ${
          isCollapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
            <Shield className="h-[18px] w-[18px]" />
          </div>
          {!isCollapsed && (
            <div className="min-w-0 truncate animate-fade-in">
              <div className="text-[15px] font-bold tracking-tight text-slate-900">SkySentinel</div>
              <div className="text-[11px] font-medium text-slate-400">Drone Security AI</div>
            </div>
          )}
        </div>

        {isMobile && (
          <button
            onClick={onCloseMobile}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Grouped nav links */}
      <nav className="smooth-scroll flex-1 space-y-5 overflow-y-auto px-3 py-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            {!isCollapsed && (
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-widest text-slate-400">
                {group.title}
              </div>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.id;
              const btn = (
                <button
                  onClick={() => {
                    onSelect(item.id);
                    onCloseMobile();
                  }}
                  className={`group relative flex w-full items-center rounded-xl transition-all duration-150 ${
                    isCollapsed ? "justify-center p-2.5" : "justify-between px-3 py-2.5"
                  } ${
                    isActive
                      ? "bg-sky-50 text-sky-700 font-semibold"
                      : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900"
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

                  {item.id === "alerts" && alertCount > 0 && (
                    isCollapsed ? (
                      <span
                        className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${
                          highAlertCount > 0 ? "bg-rose-500" : "bg-amber-400"
                        }`}
                      />
                    ) : (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                          highAlertCount > 0
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {alertCount}
                      </span>
                    )
                  )}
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
          </div>
        ))}
      </nav>

      {/* Collapse toggle (desktop) */}
      {!isMobile && (
        <div className="border-t border-slate-100 p-3">
          <Tooltip
            text={isCollapsed ? "Expand menu" : "Collapse menu"}
            side={isCollapsed ? "right" : "top"}
            className="w-full"
          >
            <button
              onClick={onToggleCollapse}
              className={`flex w-full items-center rounded-xl px-3 py-2 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 ${
                isCollapsed ? "justify-center" : "gap-2.5"
              }`}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {isCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4" />
                  <span>Collapse</span>
                </>
              )}
            </button>
          </Tooltip>
        </div>
      )}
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
