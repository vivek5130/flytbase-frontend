import { useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cpu,
  Database,
  FlaskConical,
  Loader2,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { api } from "../lib/api";
import { formatLabel, formatTime } from "../lib/format";
import type {
  CustomEventResponse,
  LLMTraceOut,
  PatrolDetailOut,
  RuleConfig,
  ScenarioInfo,
  SystemLimits,
} from "../types/api";
import { SeverityBadge } from "./Badges";
import { RuleConfigPanel } from "./RuleConfigPanel";
import { Tooltip } from "./Tooltip";
import { VisualEventBuilder } from "./VisualEventBuilder";

interface AssistantViewProps {
  patrol: PatrolDetailOut | null;
  scenarios: ScenarioInfo[];
  limits: SystemLimits | null;
  ruleConfig?: RuleConfig | null;
  onRuleConfigChange?: (next: RuleConfig) => void;
  geminiConfigured: boolean;
  onPatrolLoaded: (detail: PatrolDetailOut, note?: string) => void;
  onPatrolUpdated: (patrolId: string) => Promise<void>;
  onSummaryUpdated: (summary: string, source: string) => void;
  onOpenObservability: () => void;
}

type ChatItem =
  | { kind: "user"; text: string }
  | { kind: "system"; text: string; tone?: "info" | "success" | "error" }
  | {
      kind: "assistant";
      text: string;
      citations?: string[];
      engineLabel?: string;
      evidenceCount?: number;
      trace?: LLMTraceOut | null;
    }
  | { kind: "event_result"; result: CustomEventResponse };

const QUICK_PROMPTS = [
  "Why were security alerts triggered?",
  "Did any vehicle appear more than once?",
  "What happened near the main gate at night?",
  "Summarize people & dwell times.",
];

export function AssistantView({
  patrol,
  scenarios,
  limits,
  ruleConfig,
  onRuleConfigChange,
  geminiConfigured,
  onPatrolLoaded,
  onPatrolUpdated,
  onSummaryUpdated,
  onOpenObservability,
}: AssistantViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [openTraces, setOpenTraces] = useState<Record<number, boolean>>({});
  const [showSimPicker, setShowSimPicker] = useState(false);

  // Inline "Test an Event" drawer & "Upload Video + Rules" drawer inside Ask AI
  const [showEventBar, setShowEventBar] = useState(false);
  const [showUploadBar, setShowUploadBar] = useState(false);
  const [targetFrames, setTargetFrames] = useState(12);

  const scrollBottom = () => {
    window.setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const pushMessage = (item: ChatItem) => {
    setMessages((prev) => [...prev, item]);
    scrollBottom();
  };

  const handleLoadSim = async (scenarioKey: string) => {
    setShowSimPicker(false);
    setError(null);
    setBusy("Loading simulated patrol...");
    try {
      const detail = await api.loadSimulated(scenarioKey);
      onPatrolLoaded(detail);
      pushMessage({
        kind: "system",
        tone: "success",
        text: `Loaded simulated patrol "${detail.name}" — ${detail.frames.length} frames, ${detail.entities.length} tracked object(s), ${detail.alerts.length} alert(s). Ready for questions!`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load simulated patrol.";
      setError(msg);
      pushMessage({ kind: "system", tone: "error", text: msg });
    } finally {
      setBusy(null);
    }
  };

  const handleLoadVisionDemo = async () => {
    setError(null);
    setBusy("Loading real demo video (22 frames, 0 API calls)...");
    try {
      const detail = await api.loadVisionDemo();
      onPatrolLoaded(detail);
      pushMessage({
        kind: "system",
        tone: "success",
        text: `Loaded real aerial clip "${detail.name}" (${detail.frames.length} frames from Supabase Storage, 0 API calls). Ask anything about what appeared!`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not load demo clip.";
      setError(msg);
      pushMessage({ kind: "system", tone: "error", text: msg });
    } finally {
      setBusy(null);
    }
  };

  const handleFileUpload = async (file: File | null) => {
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".mp4") && !lower.endsWith(".mov")) {
      setError("Unsupported format. Please upload an .mp4 or .mov video.");
      return;
    }
    const maxMb = limits?.max_video_size_mb ?? 50;
    if (file.size > maxMb * 1024 * 1024) {
      setError(`File exceeds ${maxMb} MB maximum size.`);
      return;
    }
    setError(null);
    setShowUploadBar(false);
    setBusy(`Extracting ${targetFrames} frames from ${file.name} & analyzing with Gemini Vision...`);
    pushMessage({ kind: "user", text: `Uploaded video: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB, ${targetFrames} frames)` });
    try {
      const detail = await api.uploadVideo(
        file,
        targetFrames,
        file.name.replace(/\.[^.]+$/, ""),
        ruleConfig ?? undefined
      );
      onPatrolLoaded(detail);
      pushMessage({
        kind: "system",
        tone: "success",
        text: `Analyzed "${detail.name}" — ${detail.frames.length} real frames stored in Supabase, ${detail.entities.length} object group(s), ${detail.alerts.length} alert(s). Check LLM Telemetry for per-frame token & latency traces.`,
      });
      if (detail.summary) {
        pushMessage({
          kind: "assistant",
          text: detail.summary,
          engineLabel: detail.summary_source || "Summary",
          citations: [],
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Video analysis failed.";
      setError(msg);
      pushMessage({ kind: "system", tone: "error", text: msg });
    } finally {
      setBusy(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleAsk = async (rawQ: string) => {
    const trimmed = rawQ.trim();
    if (!trimmed || busy) return;
    setError(null);
    setQuestion("");

    if (!patrol) {
      setBusy("Loading default simulated patrol first...");
      try {
        const detail = await api.loadSimulated("composite_full");
        onPatrolLoaded(detail);
        pushMessage({ kind: "user", text: trimmed });
        const resp = await api.askAssistant(detail.id, trimmed);
        pushMessage({
          kind: "assistant",
          text: resp.answer,
          citations: resp.citations,
          engineLabel: resp.engine_label,
          evidenceCount: resp.evidence_count,
          trace: resp.trace,
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to query AI.");
      } finally {
        setBusy(null);
      }
      return;
    }

    pushMessage({ kind: "user", text: trimmed });
    setBusy("Thinking with patrol context...");
    try {
      const resp = await api.askAssistant(patrol.id, trimmed);
      pushMessage({
        kind: "assistant",
        text: resp.answer,
        citations: resp.citations,
        engineLabel: resp.engine_label,
        evidenceCount: resp.evidence_count,
        trace: resp.trace,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to query AI assistant.");
    } finally {
      setBusy(null);
    }
  };

  const handleRefreshSummary = async () => {
    if (!patrol || busy) return;
    setBusy("Regenerating grounded summary...");
    setError(null);
    try {
      const res = await api.regenerateSummary(patrol.id);
      onSummaryUpdated(res.summary, res.engine_label);
      pushMessage({
        kind: "assistant",
        text: res.summary,
        engineLabel: `${res.engine_label} · Summary`,
        trace: res.trace,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not refresh summary.");
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitEvent = async (payload: {
    description: string;
    timestamp_iso: string;
    zone: string;
    dwell_hint_sec?: number;
    appendToPatrol: boolean;
  }) => {
    if (busy) return;
    setError(null);
    setBusy("Testing event through deterministic rule engine...");
    pushMessage({
      kind: "user",
      text: `Test event (${payload.timestamp_iso} · ${payload.zone}): ${payload.description}`,
    });
    try {
      const res = await api.submitCustomEvent({
        patrol_id: payload.appendToPatrol && patrol ? patrol.id : null,
        description: payload.description,
        timestamp_iso: payload.timestamp_iso,
        zone: payload.zone,
        dwell_hint_sec: payload.dwell_hint_sec,
      });
      pushMessage({ kind: "event_result", result: res });
      if (payload.appendToPatrol && patrol) {
        await onPatrolUpdated(patrol.id);
      }
      setShowEventBar(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Event test failed.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Compact active context bar + quick source actions */}
      <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-sky-600" />
          <span className="truncate text-sm font-bold text-slate-900">
            {patrol ? patrol.name : "No patrol loaded yet"}
          </span>
          {patrol && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
              {patrol.frames.length} frm · {patrol.alerts.length} alert{patrol.alerts.length === 1 ? "" : "s"}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => setShowSimPicker((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Cpu className="h-3.5 w-3.5 text-slate-500" />
              Simulated
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>
            {showSimPicker && (
              <div className="absolute right-0 top-full z-30 mt-1.5 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl animate-pop-in">
                {scenarios.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => handleLoadSim(s.key)}
                    className="flex w-full flex-col rounded-lg px-3 py-2 text-left transition hover:bg-sky-50"
                  >
                    <span className="text-xs font-semibold text-slate-900">{s.name}</span>
                    <span className="text-[11px] text-slate-500">{s.frame_count} frames · {s.expected_alerts}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Tooltip text="Load real 53.9s aerial clip from Supabase Storage (0 API calls)">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={handleLoadVisionDemo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Database className="h-3.5 w-3.5 text-sky-600" />
              Real Demo
            </button>
          </Tooltip>

          {patrol && (
            <Tooltip text="Regenerate executive summary & log tokens">
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={handleRefreshSummary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5 text-slate-500" />
                Summary
              </button>
            </Tooltip>
          )}

          <button
            type="button"
            onClick={onOpenObservability}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
          >
            <Clock className="h-3.5 w-3.5 text-slate-500" />
            All Traces
          </button>
        </div>
      </div>

      {/* Unified Chat Workspace */}
      <div className="card flex h-[calc(100vh-225px)] min-h-[500px] flex-col overflow-hidden">
        {/* Messages stream */}
        <div className="smooth-scroll flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-600">
                <Bot className="h-6 w-6" />
              </div>
              <h3 className="mt-3 text-base font-bold text-slate-900">Your Drone Security Analyst</h3>
              <p className="mt-1 max-w-md text-xs text-slate-500">
                Ask about the active patrol, click the <strong>paperclip</strong> to analyze an MP4/MOV video, or click{" "}
                <strong>Test Event</strong> to run a custom scenario through the alert rules. Every AI reply includes
                latency, token counts, and the exact context sent.
              </p>
              {patrol?.summary && (
                <div className="mt-5 max-w-xl rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-left text-xs leading-relaxed text-slate-700">
                  <div className="mb-1 font-semibold text-slate-500">Active Patrol Summary</div>
                  {patrol.summary}
                </div>
              )}
            </div>
          ) : (
            messages.map((m, idx) => {
              if (m.kind === "user") {
                return (
                  <div
                    key={idx}
                    className="ml-auto max-w-[82%] rounded-2xl rounded-tr-sm bg-sky-600 px-4 py-2.5 text-sm text-white shadow-sm animate-pop-in"
                  >
                    {m.text}
                  </div>
                );
              }

              if (m.kind === "system") {
                const style =
                  m.tone === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800";
                return (
                  <div
                    key={idx}
                    className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium animate-fade-in ${style}`}
                  >
                    {m.tone === "error" ? (
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    )}
                    <span>{m.text}</span>
                  </div>
                );
              }

              if (m.kind === "event_result") {
                const r = m.result;
                return (
                  <div
                    key={idx}
                    className="mr-auto w-full max-w-[92%] space-y-2 rounded-2xl rounded-tl-sm border border-violet-200 bg-violet-50/40 p-4 text-xs animate-pop-in"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
                        <FlaskConical className="h-3.5 w-3.5 text-violet-600" />
                        Rule Engine Result
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {formatTime(r.frame.observed_at)} UTC · {formatLabel(r.frame.zone)} · {r.frame.lighting}
                      </span>
                    </div>

                    {r.detections.map((d) => (
                      <div key={d.id} className="text-slate-700">
                        Detected: <strong>{formatLabel(d.object_type)}</strong> ·{" "}
                        <span className="font-mono">{d.activity}</span>
                      </div>
                    ))}

                    {r.alerts_triggered.length === 0 ? (
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1.5 font-semibold text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" /> No alerts triggered — activity looks normal.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {r.alerts_triggered.map((a) => (
                          <div key={a.id} className="rounded-lg border border-orange-200 bg-white p-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <SeverityBadge severity={a.severity} />
                              <span className="font-mono text-[10.5px] text-slate-500">{a.rule_id}</span>
                            </div>
                            <div className="mt-1 font-semibold text-slate-900">{a.title}</div>
                            <div className="mt-0.5 text-slate-600">{a.recommended_action}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }

              // Assistant message with inline observability trace!
              const trace = m.trace;
              const isTraceOpen = Boolean(openTraces[idx]);
              return (
                <div
                  key={idx}
                  className="mr-auto w-full max-w-[92%] rounded-2xl rounded-tl-sm border border-slate-200 bg-slate-50/70 p-4 text-sm animate-pop-in"
                >
                  <div className="whitespace-pre-line leading-relaxed text-slate-800">{m.text}</div>

                  {/* Citations */}
                  {m.citations && m.citations.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.citations.slice(0, 8).map((c) => (
                        <span
                          key={c}
                          className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-slate-600"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Inline Observability Strip */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="font-semibold text-slate-700">{m.engineLabel}</span>
                      {trace && (
                        <>
                          <span className="font-mono">{trace.latency_ms.toFixed(0)} ms</span>
                          <span className="font-mono">
                            {trace.input_tokens} in / {trace.output_tokens} out tok
                          </span>
                        </>
                      )}
                      {typeof m.evidenceCount === "number" && (
                        <span>{m.evidenceCount} records</span>
                      )}
                    </div>

                    {trace && (
                      <button
                        type="button"
                        onClick={() => setOpenTraces((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-semibold text-slate-700 transition hover:border-sky-300 hover:text-sky-700"
                      >
                        {isTraceOpen ? "Hide Trace" : "Inspect Trace"}
                        {isTraceOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      </button>
                    )}
                  </div>

                  {trace && isTraceOpen && (
                    <div className="mt-3 space-y-2.5 rounded-xl border border-slate-200 bg-white p-3 text-[11px] animate-fade-in">
                      <div className="flex flex-wrap gap-3 font-mono text-slate-600">
                        <span>Model: <strong className="text-slate-900">{trace.model}</strong></span>
                        <span>Status: <strong className="text-emerald-700">{trace.status}</strong></span>
                        <span>Total Tokens: <strong className="text-slate-900">{trace.total_tokens}</strong></span>
                        <span>Context: <strong className="text-slate-900">{trace.context_chars} chars</strong></span>
                      </div>
                      <div>
                        <div className="mb-1 font-semibold uppercase tracking-wider text-slate-400">
                          Context Sent to AI
                        </div>
                        <pre className="smooth-scroll max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-200">
                          {trace.context_preview || "(empty)"}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1 font-semibold uppercase tracking-wider text-slate-400">
                          Raw Model Response
                        </div>
                        <pre className="smooth-scroll max-h-36 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-100 p-2.5 font-mono text-[10.5px] leading-relaxed text-slate-800">
                          {trace.response_preview || "(empty)"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}

          {busy && (
            <div className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-800">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {busy}
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Inline error */}
        {error && (
          <div className="mx-4 mb-2 flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <span>{error}</span>
            <button onClick={() => setError(null)} className="ml-2">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Visual "Test an Event" Form */}
        {showEventBar && (
          <VisualEventBuilder
            patrol={patrol}
            busy={Boolean(busy)}
            onClose={() => setShowEventBar(false)}
            onSubmit={handleSubmitEvent}
          />
        )}

        {/* Inline "Upload Video + Alert Rules" Drawer */}
        {showUploadBar && (
          <div className="mx-3 mb-2.5 space-y-3 rounded-2xl border border-sky-200 bg-white p-4 shadow-md sm:mx-4 animate-pop-in">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Paperclip className="h-4 w-4 text-sky-600" />
                Upload Video &amp; Choose Alert Rules
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600">
                  <span>Frames</span>
                  <input
                    type="number"
                    min={5}
                    max={limits?.max_extracted_frames ?? 30}
                    value={targetFrames}
                    onChange={(e) => setTargetFrames(Number(e.target.value) || 12)}
                    className="w-10 bg-transparent text-right font-mono font-semibold text-slate-900 focus:outline-none"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setShowUploadBar(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  aria-label="Close upload drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {ruleConfig && onRuleConfigChange && limits?.available_builtin_rules && (
              <div className="smooth-scroll max-h-[280px] overflow-y-auto pr-0.5">
                <RuleConfigPanel
                  value={ruleConfig}
                  builtinRules={limits.available_builtin_rules}
                  onChange={onRuleConfigChange}
                  defaultOpen
                  compact
                />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] text-slate-500">
                .mp4 or .mov · max {limits?.max_video_size_mb ?? 50} MB · {limits?.max_video_duration_sec ?? 180}s
              </span>
              <button
                type="button"
                disabled={Boolean(busy)}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Choose Video &amp; Analyze
              </button>
            </div>
          </div>
        )}

        {/* Quick Actions Strip directly above the composer */}
        <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/80 px-3 py-2 sm:px-4">
          <span className="shrink-0 text-[11px] font-semibold text-slate-400">Quick:</span>
          <div className="smooth-scroll flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5">
            {QUICK_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                disabled={Boolean(busy)}
                onClick={() => handleAsk(p)}
                className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-50"
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        {/* Modern Unified Composer Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(question);
          }}
          className="flex items-center gap-2 border-t border-slate-200 bg-white px-3 py-3 sm:px-4"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".mp4,.mov,video/mp4,video/quicktime"
            className="hidden"
            onChange={(e) => handleFileUpload(e.target.files?.[0] ?? null)}
          />

          <Tooltip
            text={
              geminiConfigured
                ? "Upload MP4/MOV and configure alert rules"
                : "Set GEMINI_API_KEY in backend/.env to analyze fresh videos"
            }
          >
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => {
                setShowEventBar(false);
                setShowUploadBar((v) => !v);
              }}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-50 ${
                showUploadBar
                  ? "border-sky-400 bg-sky-50 text-sky-700"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-sky-400 hover:bg-sky-50 hover:text-sky-700"
              }`}
              aria-label="Upload video"
            >
              <Paperclip className="h-4 w-4" />
            </button>
          </Tooltip>

          <Tooltip text="Test a custom scenario against the alert rules">
            <button
              type="button"
              disabled={Boolean(busy)}
              onClick={() => {
                setShowUploadBar(false);
                setShowEventBar((v) => !v);
              }}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-50 ${
                showEventBar
                  ? "border-violet-400 bg-violet-50 text-violet-700"
                  : "border-slate-200 bg-slate-50 text-slate-600 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
              }`}
              aria-label="Test an event"
            >
              <FlaskConical className="h-4 w-4" />
            </button>
          </Tooltip>

          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask anything about this patrol, or attach a video..."
            className="h-10 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 transition focus:border-sky-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/15"
          />

          <button
            type="submit"
            disabled={Boolean(busy) || !question.trim()}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-sky-600 px-4 text-sm font-semibold text-white transition hover:bg-sky-700 active:scale-[0.98] disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
