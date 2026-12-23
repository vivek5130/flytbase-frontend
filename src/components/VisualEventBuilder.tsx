import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, FlaskConical, Moon, Sun, Sunset, X } from "lucide-react";
import { formatDuration, formatLabel, formatTime } from "../lib/format";
import type { PatrolDetailOut } from "../types/api";

const ZONES = [
  "main_gate",
  "driveway",
  "parking_lot",
  "garage",
  "warehouse_yard",
  "loading_bay",
  "north_fence",
  "perimeter",
  "restricted_storage",
  "fuel_depot",
  "server_annex",
];

const RESTRICTED_ZONES = new Set(["restricted_storage", "fuel_depot", "server_annex"]);
const GATE_ZONES = new Set(["main_gate", "gate", "front_gate", "entry_gate"]);

const EXAMPLES = [
  { label: "Night Gate", desc: "Person in dark jacket approaching main gate.", time: "23:45", zone: "main_gate", dwell: 0 },
  { label: "Restricted", desc: "Unidentified person inside restricted storage.", time: "14:20", zone: "restricted_storage", dwell: 0 },
  { label: "Loitering", desc: "Person in grey hoodie loitering beside pallets.", time: "16:15", zone: "warehouse_yard", dwell: 240 },
  { label: "Normal", desc: "White delivery van unloading at bay 1.", time: "10:15", zone: "loading_bay", dwell: 0 },
];

interface VisualEventBuilderProps {
  patrol: PatrolDetailOut | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    description: string;
    timestamp_iso: string;
    zone: string;
    dwell_hint_sec?: number;
    appendToPatrol: boolean;
  }) => Promise<void>;
}

function getLighting(hhmm: string): "night" | "dusk" | "day" {
  const hour = Number(hhmm.split(":")[0]);
  if (Number.isNaN(hour)) return "day";
  if (hour >= 22 || hour < 5) return "night";
  if (hour >= 18) return "dusk";
  return "day";
}

/**
 * Minimal, single-flow "Test an Event" popover (no competing tabs or mode switches).
 * One description, one location, one time, one duration, live verdict, one primary action.
 */
export function VisualEventBuilder({ patrol, busy, onClose, onSubmit }: VisualEventBuilderProps) {
  const frames = patrol?.frames ?? [];
  const clipStart = frames.length > 0 ? formatTime(frames[0].observed_at).slice(0, 5) : null;
  const clipEnd = frames.length > 0 ? formatTime(frames[frames.length - 1].observed_at).slice(0, 5) : null;

  const [description, setDescription] = useState("Person in dark jacket approaching main gate.");
  const [zone, setZone] = useState("main_gate");
  const [time, setTime] = useState("23:45");
  const [dwellSec, setDwellSec] = useState(0);
  const [saveToPatrol, setSaveToPatrol] = useState(false);

  const lighting = getLighting(time);
  const LightIcon = lighting === "night" ? Moon : lighting === "dusk" ? Sunset : Sun;

  const applyExample = (ex: (typeof EXAMPLES)[number]) => {
    setDescription(ex.desc);
    setZone(ex.zone);
    setTime(ex.time);
    setDwellSec(ex.dwell);
  };

  // Live plain-English rule preview
  const preview = useMemo(() => {
    const desc = description.toLowerCase();
    const isPerson = /(person|man|woman|someone|individual|intruder|hoodie|jacket)/.test(desc);
    const isNight = lighting === "night";
    const triggers: Array<{ label: string; sev: "critical" | "high" | "medium" }> = [];

    if (isPerson && GATE_ZONES.has(zone) && isNight) {
      triggers.push({ label: "Person at main gate at night", sev: "high" });
    }
    if (RESTRICTED_ZONES.has(zone)) {
      triggers.push({
        label: `${isPerson ? "Person" : "Activity"} in restricted zone`,
        sev: isPerson ? "critical" : "high",
      });
    }
    if (isPerson && dwellSec >= 120) {
      triggers.push({
        label: `Loitering (${formatDuration(dwellSec)})`,
        sev: isNight ? "high" : "medium",
      });
    }
    return triggers;
  }, [description, zone, lighting, dwellSec]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || busy) return;
    await onSubmit({
      description: description.trim(),
      timestamp_iso: time,
      zone,
      dwell_hint_sec: dwellSec > 0 ? dwellSec : undefined,
      appendToPatrol: saveToPatrol && Boolean(patrol),
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-3 mb-2.5 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-lg sm:mx-4 animate-pop-in"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-violet-600" />
          <h4 className="text-sm font-bold text-slate-900">Test an Event</h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Description */}
      <div>
        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          What happened?
        </label>
        <input
          required
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Person in dark jacket near main gate"
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-900 transition focus:border-violet-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-500/15"
        />
      </div>

      {/* Single 3-column row: Location | Time | Duration */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Location
          </label>
          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 transition focus:border-violet-500 focus:bg-white focus:outline-none"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {formatLabel(z)}
                {RESTRICTED_ZONES.has(z) ? " (Restricted)" : ""}
              </option>
            ))}
          </select>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Time (UTC)
            </label>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold uppercase ${
                lighting === "night"
                  ? "text-indigo-600"
                  : lighting === "dusk"
                  ? "text-purple-600"
                  : "text-amber-600"
              }`}
            >
              <LightIcon className="h-3 w-3" />
              {lighting}
            </span>
          </div>
          <input
            type="time"
            required
            value={time}
            onChange={(e) => e.target.value && setTime(e.target.value)}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-medium text-slate-900 transition focus:border-violet-500 focus:bg-white focus:outline-none"
          />
          {clipStart && clipEnd && (
            <button
              type="button"
              onClick={() => setTime(clipStart)}
              className="mt-1 text-[11px] text-slate-400 transition hover:text-violet-600"
            >
              Use clip start ({clipStart === clipEnd ? clipStart : `${clipStart}–${clipEnd}`})
            </button>
          )}
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Duration
          </label>
          <select
            value={dwellSec}
            onChange={(e) => setDwellSec(Number(e.target.value))}
            className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-800 transition focus:border-violet-500 focus:bg-white focus:outline-none"
          >
            <option value={0}>Brief (&lt; 1 min)</option>
            <option value={60}>1 minute</option>
            <option value={120}>2 minutes (loitering)</option>
            <option value={240}>4 minutes (loitering)</option>
          </select>
        </div>
      </div>

      {/* Subtle example links */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
        <span>Try:</span>
        {EXAMPLES.map((ex, idx) => (
          <span key={ex.label} className="inline-flex items-center gap-2">
            {idx > 0 && <span className="text-slate-300">·</span>}
            <button
              type="button"
              onClick={() => applyExample(ex)}
              className="font-medium text-slate-600 transition hover:text-violet-600"
            >
              {ex.label}
            </button>
          </span>
        ))}
      </div>

      {/* Footer: Live Verdict + Run Check */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {preview.length === 0 ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              No alert — looks normal
            </span>
          ) : (
            preview.map((t) => (
              <span
                key={t.label}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                  t.sev === "critical"
                    ? "border-red-200 bg-red-50 text-red-700"
                    : t.sev === "high"
                    ? "border-orange-200 bg-orange-50 text-orange-700"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                {t.sev.toUpperCase()}: {t.label}
              </span>
            ))
          )}
        </div>

        <div className="flex items-center gap-3">
          {patrol && (
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500">
              <input
                type="checkbox"
                checked={saveToPatrol}
                onChange={(e) => setSaveToPatrol(e.target.checked)}
                className="accent-violet-600"
              />
              Save to patrol
            </label>
          )}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-violet-700 active:scale-[0.98] disabled:opacity-50"
          >
            Run Check
          </button>
        </div>
      </div>
    </form>
  );
}
