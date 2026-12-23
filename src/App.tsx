import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Loader2,
  Menu,
  Play,
  ShieldAlert,
  Users,
  X,
} from "lucide-react";
import { AlertsView } from "./components/AlertsView";
import { AssistantView } from "./components/AssistantView";
import { EntitiesView } from "./components/EntitiesView";
import { EvaluationView } from "./components/EvaluationView";
import { ObservabilityView } from "./components/ObservabilityView";
import { OverviewPanel } from "./components/OverviewPanel";
import { ReplayView } from "./components/ReplayView";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { TimelineView } from "./components/TimelineView";
import { Tooltip } from "./components/Tooltip";
import { api, ApiClientError } from "./lib/api";
import type { HealthResponse, PatrolDetailOut, PatrolOut, RuleConfig, ScenarioInfo, SystemLimits } from "./types/api";

type DashboardSubTab = "overview" | "replay" | "timeline";
type AlertsSubTab = "alerts" | "objects" | "accuracy";

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  dashboard: { title: "Dashboard", subtitle: "At-a-glance activity, patrol replay & timeline." },
  alerts: { title: "Alerts & Objects", subtitle: "Flagged security events, sightings & accuracy." },
  assistant: { title: "Ask AI", subtitle: "Chat, upload video, test events & inspect traces." },
  observability: { title: "LLM Telemetry", subtitle: "Token usage, latency charts & full AI traces." },
};

export default function App() {
  const [tab, setTab] = useState<NavTab>("dashboard");
  const [dashSub, setDashSub] = useState<DashboardSubTab>("overview");
  const [alertsSub, setAlertsSub] = useState<AlertsSubTab>("alerts");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("skysentinel_sidebar_collapsed") === "true";
    } catch {
      return false;
    }
  });

  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [limits, setLimits] = useState<SystemLimits | null>(null);
  const [ruleConfig, setRuleConfig] = useState<RuleConfig | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioInfo[]>([]);
  const [patrols, setPatrols] = useState<PatrolOut[]>([]);
  const [activePatrol, setActivePatrol] = useState<PatrolDetailOut | null>(null);

  const [loadingInit, setLoadingInit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [bannerError, setBannerError] = useState<{ message: string; hint?: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [replayStartIdx, setReplayStartIdx] = useState(0);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("skysentinel_sidebar_collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const showError = (err: unknown) => {
    if (err instanceof ApiClientError) {
      setBannerError({ message: err.message, hint: err.hint });
    } else if (err instanceof Error) {
      setBannerError({ message: err.message });
    } else {
      setBannerError({ message: "Something went wrong. Please try again." });
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3800);
  };

  const refreshPatrolListAndSelect = useCallback(async (selectId?: string) => {
    const list = await api.listPatrols();
    setPatrols(list);
    const targetId = selectId || (list[0]?.id ?? null);
    if (targetId) {
      const detail = await api.getPatrol(targetId);
      setActivePatrol(detail);
    } else {
      setActivePatrol(null);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function boot() {
      try {
        const [h, lim, scen, list] = await Promise.all([
          api.health(),
          api.limits(),
          api.scenarios(),
          api.listPatrols(),
        ]);
        if (!active) return;
        setHealth(h);
        setLimits(lim);
        setRuleConfig(lim.default_rules);
        setScenarios(scen);
        setPatrols(list);

        if (list.length > 0) {
          const detail = await api.getPatrol(list[0].id);
          if (active) setActivePatrol(detail);
        } else {
          const detail = await api.loadSimulated("composite_full");
          if (active) {
            setActivePatrol(detail);
            setPatrols(await api.listPatrols());
          }
        }
      } catch (err) {
        if (active) showError(err);
      } finally {
        if (active) setLoadingInit(false);
      }
    }
    boot();
    return () => {
      active = false;
    };
  }, []);

  const handleSelectPatrol = async (id: string) => {
    setBannerError(null);
    setBusy(true);
    setBusyLabel("Loading patrol...");
    try {
      const detail = await api.getPatrol(id);
      setActivePatrol(detail);
      setReplayStartIdx(0);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleLoadScenario = async (scenarioKey: string) => {
    setBannerError(null);
    setBusy(true);
    setBusyLabel("Running simulated patrol through safety rules...");
    try {
      const detail = await api.loadSimulated(scenarioKey);
      setActivePatrol(detail);
      setPatrols(await api.listPatrols());
      setReplayStartIdx(0);
      showToast(`Loaded "${detail.name}" — ${detail.alerts.length} alert(s) found.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleLoadVisionDemo = async () => {
    setBannerError(null);
    setBusy(true);
    setBusyLabel("Loading real demo clip (22 frames, 0 API calls)...");
    try {
      const detail = await api.loadVisionDemo();
      setActivePatrol(detail);
      setPatrols(await api.listPatrols());
      setReplayStartIdx(0);
      showToast("Demo video loaded — open Watch Replay to play it!");
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleUploadVideo = async (file: File, targetFrames: number, name: string, cfg?: RuleConfig) => {
    setBannerError(null);
    setBusy(true);
    setBusyLabel(`Analyzing ${file.name} with Gemini Vision...`);
    try {
      const detail = await api.uploadVideo(file, targetFrames, name, cfg ?? ruleConfig ?? undefined);
      setActivePatrol(detail);
      setPatrols(await api.listPatrols());
      setReplayStartIdx(0);
      showToast(`Done! Analyzed ${detail.frames.length} real frames (${detail.alerts.length} alert(s)).`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleApplyRules = async (cfg: RuleConfig) => {
    if (!activePatrol) return;
    setBannerError(null);
    setBusy(true);
    setBusyLabel("Re-running alert rules on saved observations (0 AI calls)...");
    try {
      const detail = await api.applyRules(activePatrol.id, cfg);
      setActivePatrol(detail);
      setPatrols(await api.listPatrols());
      showToast(`Rules applied — ${detail.alerts.length} alert(s) triggered.`);
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleAckAlert = async (alertId: string, ack: boolean) => {
    try {
      const updated = await api.ackAlert(alertId, ack);
      setActivePatrol((prev) =>
        prev ? { ...prev, alerts: prev.alerts.map((a) => (a.id === alertId ? updated : a)) } : prev
      );
    } catch (err) {
      showError(err);
    }
  };

  const openFromOverview = (dest: "replay" | "alerts" | "timeline" | "entities" | "assistant") => {
    if (dest === "replay") {
      setTab("dashboard");
      setDashSub("replay");
    } else if (dest === "timeline") {
      setTab("dashboard");
      setDashSub("timeline");
    } else if (dest === "alerts") {
      setTab("alerts");
      setAlertsSub("alerts");
    } else if (dest === "entities") {
      setTab("alerts");
      setAlertsSub("objects");
    } else {
      setTab("assistant");
    }
  };

  const highAlertCount =
    activePatrol?.alerts.filter((a) => a.severity === "high" || a.severity === "critical").length ?? 0;

  return (
    <div className="flex h-screen overflow-hidden bg-[#f4f7fb] text-slate-900">
      <Sidebar
        active={tab}
        onSelect={setTab}
        alertCount={activePatrol?.alerts.length ?? 0}
        highAlertCount={highAlertCount}
        collapsed={sidebarCollapsed}
        onToggleCollapse={toggleSidebar}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean top bar */}
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition hover:bg-slate-50 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
                {TAB_TITLES[tab].title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {TAB_TITLES[tab].subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {patrols.length > 0 && (
              <Tooltip text="Switch active patrol" side="bottom">
                <select
                  value={activePatrol?.id || ""}
                  onChange={(e) => handleSelectPatrol(e.target.value)}
                  className="max-w-[180px] truncate rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-slate-300 focus:border-sky-500 focus:bg-white focus:outline-none sm:max-w-[260px]"
                >
                  {patrols.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Tooltip>
            )}
          </div>
        </header>

        {/* Smooth scrolling content area */}
        <main className="smooth-scroll flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl space-y-5">
            {bannerError && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 shadow-sm animate-pop-in">
                <div className="flex items-start gap-2.5">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div>
                    <div className="font-semibold">{bannerError.message}</div>
                    {bannerError.hint && <p className="mt-0.5 text-xs text-red-700">{bannerError.hint}</p>}
                  </div>
                </div>
                <button
                  onClick={() => setBannerError(null)}
                  className="rounded-lg p-1 text-red-500 transition hover:bg-red-100"
                  aria-label="Dismiss error"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {toast && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800 shadow-sm animate-pop-in">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                {toast}
              </div>
            )}

            {loadingInit ? (
              <div className="card flex flex-col items-center justify-center gap-3 p-16 text-sm font-medium text-slate-500">
                <Loader2 className="h-6 w-6 animate-spin text-sky-600" />
                <span>Starting SkySentinel AI...</span>
              </div>
            ) : (
              <div key={tab} className="space-y-4 animate-page-in">
                {/* 1. Dashboard (Overview | Watch Replay | Timeline) */}
                {tab === "dashboard" && (
                  <>
                    <SubTabBar
                      value={dashSub}
                      onChange={setDashSub}
                      items={[
                        { id: "overview", label: "Overview", icon: LayoutGrid },
                        { id: "replay", label: "Watch Replay", icon: Play },
                        { id: "timeline", label: "Timeline", icon: Clock },
                      ]}
                    />

                    {dashSub === "overview" && (
                      <OverviewPanel
                        patrol={activePatrol}
                        scenarios={scenarios}
                        limits={limits}
                        ruleConfig={ruleConfig}
                        onRuleConfigChange={setRuleConfig}
                        geminiConfigured={Boolean(health?.gemini_configured)}
                        busy={busy}
                        busyLabel={busyLabel}
                        onLoadScenario={handleLoadScenario}
                        onLoadVisionDemo={handleLoadVisionDemo}
                        onUploadVideo={handleUploadVideo}
                        onOpenTab={openFromOverview}
                      />
                    )}
                    {dashSub === "replay" &&
                      (activePatrol ? (
                        <ReplayView
                          patrol={activePatrol}
                          initialFrameIndex={replayStartIdx}
                          onInspectAlerts={() => {
                            setTab("alerts");
                            setAlertsSub("alerts");
                          }}
                        />
                      ) : (
                        <EmptyPatrolPrompt onGoAskAI={() => setTab("assistant")} />
                      ))}
                    {dashSub === "timeline" &&
                      (activePatrol ? (
                        <TimelineView
                          patrol={activePatrol}
                          onJumpToReplay={(idx) => {
                            setReplayStartIdx(idx);
                            setDashSub("replay");
                          }}
                        />
                      ) : (
                        <EmptyPatrolPrompt onGoAskAI={() => setTab("assistant")} />
                      ))}
                  </>
                )}

                {/* 2. Alerts & Objects (Alerts | Tracked Objects | Accuracy) */}
                {tab === "alerts" && (
                  <>
                    <SubTabBar
                      value={alertsSub}
                      onChange={setAlertsSub}
                      items={[
                        {
                          id: "alerts",
                          label: `Alerts${activePatrol ? ` (${activePatrol.alerts.length})` : ""}`,
                          icon: ShieldAlert,
                        },
                        {
                          id: "objects",
                          label: `Tracked Objects${activePatrol ? ` (${activePatrol.entities.length})` : ""}`,
                          icon: Users,
                        },
                        { id: "accuracy", label: "Accuracy", icon: BarChart3 },
                      ]}
                    />

                    {alertsSub === "alerts" &&
                      (activePatrol ? (
                        <AlertsView
                          patrol={activePatrol}
                          ruleConfig={ruleConfig}
                          builtinRules={limits?.available_builtin_rules ?? []}
                          onRuleConfigChange={setRuleConfig}
                          onApplyRules={handleApplyRules}
                          applyingRules={busy}
                          onAckAlert={handleAckAlert}
                        />
                      ) : (
                        <EmptyPatrolPrompt onGoAskAI={() => setTab("assistant")} />
                      ))}
                    {alertsSub === "objects" &&
                      (activePatrol ? (
                        <EntitiesView patrol={activePatrol} />
                      ) : (
                        <EmptyPatrolPrompt onGoAskAI={() => setTab("assistant")} />
                      ))}
                    {alertsSub === "accuracy" && <EvaluationView />}
                  </>
                )}

                {/* 3. Unified Ask AI (Chat + Upload + Simulated + Test Event + Inline Traces) */}
                {tab === "assistant" && (
                  <AssistantView
                    patrol={activePatrol}
                    scenarios={scenarios}
                    limits={limits}
                    ruleConfig={ruleConfig}
                    onRuleConfigChange={setRuleConfig}
                    geminiConfigured={Boolean(health?.gemini_configured)}
                    onPatrolLoaded={async (detail) => {
                      setActivePatrol(detail);
                      setPatrols(await api.listPatrols());
                      setReplayStartIdx(0);
                    }}
                    onPatrolUpdated={async (id) => {
                      await refreshPatrolListAndSelect(id);
                    }}
                    onSummaryUpdated={(summary, source) =>
                      setActivePatrol((prev) =>
                        prev ? { ...prev, summary, summary_source: source } : prev
                      )
                    }
                    onOpenObservability={() => setTab("observability")}
                  />
                )}

                {/* 4. LLM Telemetry & Observability */}
                {tab === "observability" && <ObservabilityView />}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function SubTabBar<T extends string>({
  items,
  value,
  onChange,
}: {
  items: Array<{ id: T; label: string; icon: typeof LayoutGrid }>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/90 bg-white p-1 shadow-sm">
      {items.map((item) => {
        const Icon = item.icon;
        const active = value === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onChange(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
              active
                ? "bg-sky-50 text-sky-700 shadow-sm"
                : "text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <Icon className={`h-3.5 w-3.5 ${active ? "text-sky-600" : "text-slate-400"}`} />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function EmptyPatrolPrompt({ onGoAskAI }: { onGoAskAI: () => void }) {
  return (
    <div className="card p-12 text-center">
      <p className="text-sm text-slate-600">Load a demo patrol or upload a video in Ask AI to explore this view.</p>
      <button
        onClick={onGoAskAI}
        className="mt-4 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700"
      >
        Open Ask AI
      </button>
    </div>
  );
}
