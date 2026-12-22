import { AlertCircle, Clock, Eye, MapPin, Repeat } from "lucide-react";
import { formatDuration, formatLabel, formatTime } from "../lib/format";
import type { PatrolDetailOut } from "../types/api";
import { InfoTip } from "./Tooltip";

export function EntitiesView({ patrol }: { patrol: PatrolDetailOut }) {
  const entities = patrol.entities;

  if (entities.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No entity histories recorded for this patrol yet.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card flex items-center justify-between gap-2 px-4 py-3 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          Similar-looking vehicles are flagged as <strong>possible matches</strong>, never confirmed identities.
          <InfoTip text="Without a verified license plate, we match cautiously using color, type, and model. No facial recognition is used on people." />
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {entities.map((e) => (
          <div
            key={e.id}
            className={`card card-hover p-5 ${
              e.possible_repeat_visit ? "border-amber-300 ring-1 ring-amber-200/60" : ""
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">{e.display_label}</h3>
                  {e.possible_repeat_visit && (
                    <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      <Repeat className="h-3 w-3" />
                      POSSIBLE REPEAT
                    </span>
                  )}
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-slate-400">{e.signature_key}</div>
              </div>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                {formatLabel(e.object_type)}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
              <Metric label="Appearances" value={String(e.appearance_count)} icon={Eye} />
              <Metric label="Est. Dwell" value={formatDuration(e.dwell_time_sec)} icon={Clock} />
              <Metric label="First Seen" value={formatTime(e.first_seen_at)} icon={Clock} />
              <Metric label="Last Seen" value={formatTime(e.last_seen_at)} icon={Clock} />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <MapPin className="h-3 w-3" /> Zones:
              </span>
              {e.zones.map((z) => (
                <span key={z} className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700">
                  {formatLabel(z)}
                </span>
              ))}
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-500">Frames:</span>
              {e.frame_refs.map((ref) => (
                <span
                  key={ref}
                  className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
                >
                  {ref}
                </span>
              ))}
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{e.match_confidence_note}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Metric({ label, value, icon: Icon }: { label: string; value: string; icon: typeof Eye }) {
  return (
    <div className="rounded border border-slate-100 bg-slate-50 px-2.5 py-1.5">
      <div className="flex items-center gap-1 text-[10px] uppercase tracking-wide text-slate-500">
        <Icon className="h-3 w-3 text-slate-400" />
        {label}
      </div>
      <div className="mt-0.5 font-mono text-xs font-semibold text-slate-900">{value}</div>
    </div>
  );
}
