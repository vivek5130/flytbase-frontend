import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Cpu,
  Database,
  Loader2,
  MessageSquare,
  Play,
  Upload,
  Users,
  Video,
} from "lucide-react";
import { formatDuration } from "../lib/format";
import type { PatrolDetailOut, ScenarioInfo, SystemLimits } from "../types/api";
import { SourceBadge } from "./Badges";
import { PatrolChartsRow } from "./PatrolCharts";
import { InfoTip } from "./Tooltip";

interface OverviewPanelProps {
  patrol: PatrolDetailOut | null;
  scenarios: ScenarioInfo[];
  limits: SystemLimits | null;
  geminiConfigured: boolean;
  busy: boolean;
  busyLabel: string;
  onLoadScenario: (scenarioKey: string) => void;
  onLoadVisionDemo: () => void;
  onUploadVideo: (file: File, targetFrames: number, name: string) => void;
  onOpenTab: (tab: "replay" | "alerts" | "timeline" | "entities" | "assistant") => void;
}

export function OverviewPanel({
  patrol,
  scenarios,
  limits,
  geminiConfigured,
  busy,
  busyLabel,
  onLoadScenario,
  onLoadVisionDemo,
  onUploadVideo,
  onOpenTab,
}: OverviewPanelProps) {
  const [ingestMode, setIngestMode] = useState<"simulated" | "vision">("simulated");
  const [selectedScenario, setSelectedScenario] = useState<string>("composite_full");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetFrames, setTargetFrames] = useState<number>(20);
  const [customName, setCustomName] = useState<string>("");
  const [fileError, setFileError] = useState<string | null>(null);

  const handleFileChange = (file: File | null) => {
    setFileError(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const lower = file.name.toLowerCase();
    if (!lower.endsWith(".mp4") && !lower.endsWith(".mov")) {
      setFileError("Please choose an MP4 or MOV video file.");
      setSelectedFile(null);
      return;
    }
    const maxMb = limits?.max_video_size_mb ?? 50;
    if (file.size > maxMb * 1024 * 1024) {
      setFileError(`File is larger than ${maxMb} MB.`);
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const highCount = patrol?.stats?.high_or_critical_alerts ?? 0;

  return (
    <div className="space-y-6">
      {/* Compact active-patrol hero strip */}
      {patrol && (
        <div className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900 sm:text-xl">{patrol.name}</h2>
              <SourceBadge mode={patrol.mode} />
            </div>
            {patrol.summary && (
              <p className="max-w-2xl text-sm text-slate-500">{patrol.summary}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button
              onClick={() => onOpenTab("replay")}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-sky-700 active:scale-[0.98]"
            >
              <Play className="h-4 w-4" />
              Watch Replay
            </button>
            <button
              onClick={() => onOpenTab("assistant")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MessageSquare className="h-4 w-4 text-slate-400" />
              Ask AI
            </button>
          </div>
        </div>
      )}

      {/* 4 clean KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Frames"
          tip="Total snapshots indexed in Supabase for this patrol."
          value={patrol ? String(patrol.frames.length) : "—"}
          icon={Video}
          tone="sky"
          onClick={() => patrol && onOpenTab("timeline")}
        />
        <KpiCard
          label="Objects"
          tip="People and vehicles grouped across frames."
          value={patrol ? String(patrol.entities.length) : "—"}
          icon={Users}
          tone="indigo"
          onClick={() => patrol && onOpenTab("entities")}
        />
        <KpiCard
          label="Alerts"
          tip="Raised strictly by transparent rules — never guessed by AI."
          value={patrol ? String(patrol.alerts.length) : "—"}
          icon={AlertTriangle}
          tone={highCount > 0 ? "rose" : "emerald"}
          onClick={() => patrol && onOpenTab("alerts")}
        />
        <KpiCard
          label="Duration"
          tip="Total time window covered by this patrol."
          value={patrol ? formatDuration(patrol.duration_sec) : "—"}
          icon={Database}
          tone="slate"
          onClick={() => patrol && onOpenTab("replay")}
        />
      </div>

      {/* Visual charts row (instant visual clarity!) */}
      {patrol && <PatrolChartsRow patrol={patrol} />}

      {/* Simple Load / Upload switcher */}
      <div className="card overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">Load Another Patrol</h3>
            <InfoTip text="Switch between instant simulated scenarios, our real aerial demo clip, or upload your own MP4/MOV video." />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            <button
              onClick={() => setIngestMode("simulated")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                ingestMode === "simulated"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              Simulated Demo
            </button>
            <button
              onClick={() => setIngestMode("vision")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                ingestMode === "vision"
                  ? "bg-white text-slate-900 shadow-sm"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              <Camera className="h-3.5 w-3.5" />
              Real Video
            </button>
          </div>
        </div>

        <div className="p-6">
          {busy && (
            <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900 animate-fade-in">
              <Loader2 className="h-4 w-4 animate-spin text-sky-600" />
              {busyLabel || "Loading..."}
            </div>
          )}

          {ingestMode === "simulated" ? (
            <div className="space-y-4 animate-fade-in">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {scenarios.map((s) => {
                  const active = selectedScenario === s.key;
                  return (
                    <button
                      key={s.key}
                      onClick={() => setSelectedScenario(s.key)}
                      className={`flex flex-col rounded-xl border p-4 text-left transition ${
                        active
                          ? "border-sky-500 bg-sky-50/50 ring-2 ring-sky-500/15"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{s.name}</span>
                        <InfoTip text={`${s.description} (${s.expected_alerts})`} />
                      </div>
                      <span className="mt-2 font-mono text-[11px] text-slate-400">
                        {s.frame_count} frames · {s.duration_label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  disabled={busy}
                  onClick={() => onLoadScenario(selectedScenario)}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                >
                  Load Scenario
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 animate-fade-in">
              <div className="flex flex-col justify-between rounded-xl border border-sky-200/80 bg-sky-50/40 p-5">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                      <Database className="h-4 w-4 text-sky-600" />
                      Preloaded Demo Clip
                      <InfoTip text="Real 53.9s aerial parking lot clip stored in Supabase Storage with 22 extracted frames. Plays instantly with zero API calls." />
                    </span>
                    <span className="rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-sky-700">
                      Free · Instant
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-600">
                    22 real video frames ready to replay immediately — no upload or API key needed.
                  </p>
                  <div className="mt-3 flex gap-4 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Real aerial footage
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Supabase Storage
                    </span>
                  </div>
                </div>
                <button
                  disabled={busy}
                  onClick={onLoadVisionDemo}
                  className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-50"
                >
                  <Play className="h-4 w-4" />
                  Load Demo Video
                </button>
              </div>

              <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-base font-bold text-slate-900">
                      <Upload className="h-4 w-4 text-slate-700" />
                      Upload MP4 / MOV
                      <InfoTip
                        text={`Max ${limits?.max_video_size_mb ?? 50} MB · ${limits?.max_video_duration_sec ?? 180}s · up to ${
                          limits?.max_extracted_frames ?? 30
                        } frames analyzed with ${limits?.gemini_vision_model ?? "gemini-3.5-flash-lite"}.`}
                      />
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        geminiConfigured
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-amber-200 bg-amber-50 text-amber-800"
                      }`}
                    >
                      {geminiConfigured ? "AI Ready" : "No Key"}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={customName}
                      onChange={(e) => setCustomName(e.target.value)}
                      placeholder="Label (optional)"
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
                    />
                    <label className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
                      <span>Frames</span>
                      <input
                        type="number"
                        min={5}
                        max={limits?.max_extracted_frames ?? 30}
                        value={targetFrames}
                        onChange={(e) => setTargetFrames(Number(e.target.value) || 20)}
                        className="w-12 bg-transparent text-right font-mono font-semibold text-slate-900 focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 px-4 py-4 text-center transition hover:border-sky-400 hover:bg-sky-50/30">
                    <Upload className="h-5 w-5 text-sky-500" />
                    <span className="mt-1 text-sm font-semibold text-slate-700">
                      {selectedFile ? selectedFile.name : "Choose a video file"}
                    </span>
                    <span className="text-xs text-slate-400">
                      {selectedFile
                        ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB`
                        : `.mp4 or .mov · max ${limits?.max_video_size_mb ?? 50} MB`}
                    </span>
                    <input
                      type="file"
                      accept=".mp4,.mov,video/mp4,video/quicktime"
                      className="hidden"
                      onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                    />
                  </label>

                  {fileError && <p className="text-xs font-semibold text-rose-600">{fileError}</p>}
                </div>

                <button
                  disabled={busy || !selectedFile}
                  onClick={() => selectedFile && onUploadVideo(selectedFile, targetFrames, customName)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
                >
                  <Camera className="h-4 w-4" />
                  Analyze with AI
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const TONE_MAP = {
  sky: { bg: "bg-sky-50", text: "text-sky-600", num: "text-slate-900" },
  indigo: { bg: "bg-indigo-50", text: "text-indigo-600", num: "text-slate-900" },
  rose: { bg: "bg-rose-50", text: "text-rose-600", num: "text-rose-700" },
  emerald: { bg: "bg-emerald-50", text: "text-emerald-600", num: "text-emerald-700" },
  slate: { bg: "bg-slate-100", text: "text-slate-600", num: "text-slate-900" },
};

function KpiCard({
  label,
  tip,
  value,
  icon: Icon,
  tone,
  onClick,
}: {
  label: string;
  tip: string;
  value: string;
  icon: typeof Video;
  tone: keyof typeof TONE_MAP;
  onClick?: () => void;
}) {
  const t = TONE_MAP[tone];
  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === "Enter" && onClick?.()}
      className="card card-hover flex cursor-pointer items-center justify-between gap-3 p-5"
    >
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          {label}
          <InfoTip text={tip} />
        </div>
        <div className={`mt-1.5 font-mono text-3xl font-bold tabular-nums ${t.num}`}>{value}</div>
      </div>
      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.bg} ${t.text}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
