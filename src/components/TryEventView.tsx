import { useState } from "react";
import { AlertTriangle, CheckCircle2, FlaskConical, Loader2 } from "lucide-react";
import { api } from "../lib/api";
import { formatTime } from "../lib/format";
import type { CustomEventResponse, PatrolDetailOut } from "../types/api";
import { SeverityBadge, SourceBadge } from "./Badges";
import { InfoTip } from "./Tooltip";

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

export function TryEventView({
  activePatrol,
  onAppendedToPatrol,
}: {
  activePatrol: PatrolDetailOut | null;
  onAppendedToPatrol: (patrolId: string) => void;
}) {
  const [description, setDescription] = useState("Person in dark jacket standing near the main gate keypad.");
  const [timestamp, setTimestamp] = useState("23:45");
  const [zone, setZone] = useState("main_gate");
  const [objectType, setObjectType] = useState("");
  const [color, setColor] = useState("");
  const [dwellHint, setDwellHint] = useState("");
  const [appendToActive, setAppendToActive] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CustomEventResponse | null>(null);

  const presets = [
    { label: "Night Main Gate Person", desc: "Person in dark jacket approaching main gate.", time: "23:45", zone: "main_gate", dwell: "" },
    { label: "Restricted Storage Intrusion", desc: "Unidentified person inside restricted storage cage.", time: "14:20", zone: "restricted_storage", dwell: "" },
    { label: "Loitering 3.5 min", desc: "Person in grey hoodie loitering beside pallets.", time: "16:30", zone: "warehouse_yard", dwell: "210" },
    { label: "Normal Delivery (0 alerts)", desc: "White delivery van unloading smoothly at bay 1.", time: "10:15", zone: "loading_bay", dwell: "" },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const res = await api.submitCustomEvent({
        patrol_id: appendToActive && activePatrol ? activePatrol.id : null,
        description,
        timestamp_iso: timestamp,
        zone,
        object_type: objectType || undefined,
        color: color || undefined,
        dwell_hint_sec: dwellHint ? Number(dwellHint) : undefined,
      });
      setResult(res);
      if (appendToActive && activePatrol) {
        onAppendedToPatrol(activePatrol.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to evaluate custom event.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <form onSubmit={handleSubmit} className="card space-y-4 p-5">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-violet-600" />
          <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
            Test an Event
            <InfoTip text="Describe any hypothetical event, pick a time and zone, and watch the exact same safety rules used by live patrols evaluate it." />
          </h3>
          <SourceBadge mode="manual" />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => (
            <button
              type="button"
              key={p.label}
              onClick={() => {
                setDescription(p.desc);
                setTimestamp(p.time);
                setZone(p.zone);
                setDwellHint(p.dwell);
              }}
              className="rounded border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-sky-400 hover:text-sky-700"
            >
              {p.label}
            </button>
          ))}
        </div>

        <label className="block space-y-1 text-xs">
          <span className="font-medium text-slate-700">Frame / Event Description</span>
          <textarea
            required
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Timestamp (HH:MM or ISO-8601)</span>
            <input
              required
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              placeholder="23:45"
              className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-sky-500 focus:outline-none"
            />
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Location / Zone</span>
            <select
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            >
              {ZONES.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Object (optional)</span>
            <input
              value={objectType}
              onChange={(e) => setObjectType(e.target.value)}
              placeholder="auto-infer"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Color (optional)</span>
            <input
              value={color}
              onChange={(e) => setColor(e.target.value)}
              placeholder="blue / white"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs focus:border-sky-500 focus:outline-none"
            />
          </label>
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-slate-700">Dwell Hint (sec)</span>
            <input
              type="number"
              min={0}
              max={7200}
              value={dwellHint}
              onChange={(e) => setDwellHint(e.target.value)}
              placeholder="e.g. 180"
              className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-xs focus:border-sky-500 focus:outline-none"
            />
          </label>
        </div>

        {activePatrol && (
          <label className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={appendToActive}
              onChange={(e) => setAppendToActive(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span>
              Append to active patrol <strong>{activePatrol.name}</strong> (enables cross-frame repeat vehicle testing)
            </span>
          </label>
        )}

        {error && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FlaskConical className="h-4 w-4" />}
          Test Against Rule Engine
        </button>
      </form>

      {/* Evaluation Output */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-900">Rule Engine Output</h3>
        {!result ? (
          <p className="mt-4 text-xs text-slate-500">
            Submit an event to inspect the normalized observation, synchronized simulated telemetry, affected entity,
            and deterministic rule decisions.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="rounded-md border border-slate-100 bg-slate-50 p-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-semibold text-slate-900">
                  {formatTime(result.frame.observed_at)} UTC · {result.frame.zone} · {result.frame.lighting}
                </span>
                <SourceBadge mode={result.frame.source_mode} />
              </div>
              {result.detections.map((d) => (
                <div key={d.id} className="mt-1.5 text-slate-700">
                  Normalized: <strong>{d.object_type}</strong> · activity <code>{d.activity}</code> · signature{" "}
                  <code className="text-[11px]">{d.signature_key}</code>
                </div>
              ))}
            </div>

            {result.alerts_triggered.length === 0 ? (
              <div className="flex items-start gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <div className="font-semibold">No Alerts Triggered</div>
                  <p className="mt-0.5">Event passed all deterministic security checks cleanly.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {result.alerts_triggered.map((a) => (
                  <div key={a.id} className="rounded-md border border-orange-200 bg-orange-50/60 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={a.severity} />
                      <span className="font-mono text-[11px] text-slate-600">{a.rule_id}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 font-semibold text-slate-900">
                      <AlertTriangle className="h-3.5 w-3.5 text-orange-600" />
                      {a.title}
                    </div>
                    <p className="mt-1 text-slate-700">{a.explanation}</p>
                    <p className="mt-1 text-sky-900">
                      <strong>Action:</strong> {a.recommended_action}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-md border border-slate-100 bg-slate-50 p-3 text-[11px] text-slate-600">
              <div className="font-semibold text-slate-700">Rule Trace:</div>
              <ul className="mt-1 list-inside list-disc space-y-0.5">
                {result.rule_notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
