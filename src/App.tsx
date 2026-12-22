import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, Menu, Sparkles, X } from "lucide-react";
import { AlertsView } from "./components/AlertsView";
import { AssistantView } from "./components/AssistantView";
import { EntitiesView } from "./components/EntitiesView";
import { EvaluationView } from "./components/EvaluationView";
import { OverviewPanel } from "./components/OverviewPanel";
import { ReplayView } from "./components/ReplayView";
import { Sidebar, type NavTab } from "./components/Sidebar";
import { TimelineView } from "./components/TimelineView";
import { Tooltip } from "./components/Tooltip";
import { TryEventView } from "./components/TryEventView";
import { api, ApiClientError } from "./lib/api";
import type { HealthResponse, PatrolDetailOut, PatrolOut, ScenarioInfo, SystemLimits } from "./types/api";

const TAB_TITLES: Record<NavTab, { title: string; subtitle: string }> = {
  overview: { title: "Overview", subtitle: "At-a-glance activity, charts, and patrol loader." },
  replay: { title: "Watch Replay", subtitle: "Step through frames, flight map & alerts." },
  timeline: { title: "Timeline", subtitle: "Search and filter patrol snapshots." },
  entities: { title: "Tracked Objects", subtitle: "People & vehicles spotted across frames." },
  alerts: { title: "Alerts", subtitle: "Flagged events with clear reasons & actions." },
  assistant: { title: "Ask AI", subtitle: "Plain-English answers backed by patrol evidence." },
  "try-event": { title: "Test an Event", subtitle: "Try any custom scenario against safety rules." },
  evaluation: { title: "Accuracy", subtitle: "Real benchmark scores and limitations." },
};

export default function App() {
  const [tab, setTab] = useState<NavTab>("overview");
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
      showToast("Demo video loaded — click Watch Replay to play it!");
    } catch (err) {
      showError(err);
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  };

  const handleUploadVideo = async (file: File, targetFrames: number, name: string) => {
    setBannerError(null);
    setBusy(true);
    setBusyLabel(`Analyzing ${file.name} with Gemini Vision...`);
    try {
      const detail = await api.uploadVideo(file, targetFrames, name);
      setActivePatrol(detail);
      setPatrols(await api.listPatrols());
      setReplayStartIdx(0);
      showToast(`Done! Analyzed ${detail.frames.length} real frames.`);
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
        prev
          ? { ...prev, alerts: prev.alerts.map((a) => (a.id === alertId ? updated : a)) }
          : prev
      );
    } catch (err) {
      showError(err);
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
        {/* Top bar */}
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
              <Tooltip text="Switch between your loaded patrols" side="bottom">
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

            <Tooltip
              text={
                health?.database_connected
                  ? "Connected to Supabase PostgreSQL & Storage."
                  : health?.database_error || "Database unreachable."
              }
              side="bottom"
            >
              <span
                className={`hidden cursor-help items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${health?.database_connected
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-red-200 bg-red-50 text-red-700"
                  }`}
              >
                <Database className="h-3 w-3" />
                {health?.database_connected ? "DB Ready" : "DB Offline"}
              </span>
            </Tooltip>

            <Tooltip
              text={
                health?.gemini_configured
                  ? "Live Gemini Vision & AI Q&A are enabled."
                  : "No Gemini API key set — demo modes & local fallback Q&A still work."
              }
              side="bottom"
            >
              <span
                className={`hidden cursor-help items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold md:inline-flex ${health?.gemini_configured
                    ? "border-sky-200 bg-sky-50 text-sky-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                  }`}
              >
                <Sparkles className="h-3 w-3" />
                {health?.gemini_configured ? "AI Live" : "Demo Mode"}
              </span>
            </Tooltip>
          </div>
        </header>

        {/* Smooth scrolling content area */}
        <main className="smooth-scroll flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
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
              <div key={tab} className="animate-page-in">
                {tab === "overview" && (
                  <OverviewPanel
                    patrol={activePatrol}
                    scenarios={scenarios}
                    limits={limits}
                    geminiConfigured={Boolean(health?.gemini_configured)}
                    busy={busy}
                    busyLabel={busyLabel}
                    onLoadScenario={handleLoadScenario}
                    onLoadVisionDemo={handleLoadVisionDemo}
                    onUploadVideo={handleUploadVideo}
                    onOpenTab={(next) => setTab(next)}
                  />
                )}

                {tab === "replay" &&
                  (activePatrol ? (
                    <ReplayView
                      patrol={activePatrol}
                      initialFrameIndex={replayStartIdx}
                      onInspectAlerts={() => setTab("alerts")}
                    />
                  ) : (
                    <EmptyPatrolPrompt onGoOverview={() => setTab("overview")} />
                  ))}

                {tab === "timeline" &&
                  (activePatrol ? (
                    <TimelineView
                      patrol={activePatrol}
                      onJumpToReplay={(idx) => {
                        setReplayStartIdx(idx);
                        setTab("replay");
                      }}
                    />
                  ) : (
                    <EmptyPatrolPrompt onGoOverview={() => setTab("overview")} />
                  ))}

                {tab === "entities" &&
                  (activePatrol ? (
                    <EntitiesView patrol={activePatrol} />
                  ) : (
                    <EmptyPatrolPrompt onGoOverview={() => setTab("overview")} />
                  ))}

                {tab === "alerts" &&
                  (activePatrol ? (
                    <AlertsView patrol={activePatrol} onAckAlert={handleAckAlert} />
                  ) : (
                    <EmptyPatrolPrompt onGoOverview={() => setTab("overview")} />
                  ))}

                {tab === "assistant" &&
                  (activePatrol ? (
                    <AssistantView
                      patrol={activePatrol}
                      onSummaryUpdated={(summary, source) =>
                        setActivePatrol((prev) =>
                          prev ? { ...prev, summary, summary_source: source } : prev
                        )
                      }
                    />
                  ) : (
                    <EmptyPatrolPrompt onGoOverview={() => setTab("overview")} />
                  ))}

                {tab === "try-event" && (
                  <TryEventView
                    activePatrol={activePatrol}
                    onAppendedToPatrol={async (id) => {
                      await refreshPatrolListAndSelect(id);
                      showToast("Event added and safety rules re-checked.");
                    }}
                  />
                )}

                {tab === "evaluation" && <EvaluationView />}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function EmptyPatrolPrompt({ onGoOverview }: { onGoOverview: () => void }) {
  return (
    <div className="card p-12 text-center">
      <p className="text-sm text-slate-600">Load a patrol from Home to explore this screen.</p>
      <button
        onClick={onGoOverview}
        className="mt-4 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700"
      >
        Go to Home &amp; Load
      </button>
    </div>
  );
}
