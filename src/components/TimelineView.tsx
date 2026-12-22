import { useMemo, useState } from "react";
import { Filter, Play, Search } from "lucide-react";
import { mediaUrl } from "../lib/api";
import { formatLabel, formatTime } from "../lib/format";
import type { PatrolDetailOut } from "../types/api";
import { RealFrameBadge, SourceBadge } from "./Badges";
import { InfoTip } from "./Tooltip";

interface TimelineViewProps {
  patrol: PatrolDetailOut;
  onJumpToReplay: (frameIndex: number) => void;
}

export function TimelineView({ patrol, onJumpToReplay }: TimelineViewProps) {
  const [search, setSearch] = useState("");
  const [objectFilter, setObjectFilter] = useState("");
  const [zoneFilter, setZoneFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [timeWindow, setTimeWindow] = useState<"" | "morning" | "afternoon" | "evening" | "night">("");
  const [fromTime, setFromTime] = useState("");
  const [toTime, setToTime] = useState("");

  const zones = useMemo(
    () => Array.from(new Set(patrol.frames.map((f) => f.zone))).sort(),
    [patrol.frames]
  );
  const objectTypes = useMemo(() => {
    const s = new Set<string>();
    patrol.frames.forEach((f) => f.detections.forEach((d) => s.add(d.object_type)));
    return Array.from(s).sort();
  }, [patrol.frames]);

  const toMinutes = (hhmm: string): number | null => {
    const parts = hhmm.split(":");
    if (parts.length < 2) return null;
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    if (Number.isNaN(h) || Number.isNaN(m)) return null;
    return h * 60 + m;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minFrom = fromTime ? toMinutes(fromTime) : null;
    const minTo = toTime ? toMinutes(toTime) : null;
    return patrol.frames.filter((f) => {
      if (zoneFilter && f.zone !== zoneFilter) return false;
      if (sourceFilter && f.source_mode !== sourceFilter) return false;
      if (objectFilter && !f.detections.some((d) => d.object_type === objectFilter)) return false;

      const hhmm = formatTime(f.observed_at).slice(0, 5);
      const mins = toMinutes(hhmm);
      if (mins !== null) {
        const hour = Math.floor(mins / 60);
        if (timeWindow === "morning" && !(hour >= 5 && hour < 12)) return false;
        if (timeWindow === "afternoon" && !(hour >= 12 && hour < 18)) return false;
        if (timeWindow === "evening" && !(hour >= 18 && hour < 22)) return false;
        if (timeWindow === "night" && !(hour >= 22 || hour < 5)) return false;
        if (minFrom !== null && mins < minFrom) return false;
        if (minTo !== null && mins > minTo) return false;
      }

      if (q) {
        const text = [
          f.scene_description,
          f.zone,
          f.lighting,
          ...f.detections.map((d) => `${d.object_type} ${d.activity} ${d.description} ${JSON.stringify(d.attributes)}`),
        ]
          .join(" ")
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [patrol.frames, search, objectFilter, zoneFilter, sourceFilter, timeWindow, fromTime, toTime]);

  const hasFilters = Boolean(search || objectFilter || zoneFilter || sourceFilter || timeWindow || fromTime || toTime);

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="card space-y-3 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search objects, colors, activities..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={objectFilter}
            onChange={(e) => setObjectFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-sky-500 focus:bg-white focus:outline-none"
          >
            <option value="">All Objects</option>
            {objectTypes.map((ot) => (
              <option key={ot} value={ot}>
                {formatLabel(ot)}
              </option>
            ))}
          </select>
          <select
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-sky-500 focus:bg-white focus:outline-none"
          >
            <option value="">All Zones</option>
            {zones.map((z) => (
              <option key={z} value={z}>
                {formatLabel(z)}
              </option>
            ))}
          </select>
          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-sky-500 focus:bg-white focus:outline-none"
          >
            <option value="">All Sources</option>
            <option value="simulated">Simulated</option>
            <option value="vision_cached">Cached Vision</option>
            <option value="vision_live">Fresh Gemini AI</option>
            <option value="manual">Manual Event</option>
          </select>
        </div>

        {/* Time-of-day quick filter + exact range */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              ["", "All Times"],
              ["morning", "Morning"],
              ["afternoon", "Afternoon"],
              ["evening", "Evening"],
              ["night", "Night"],
            ] as const).map(([key, label]) => (
              <button
                key={key || "all"}
                onClick={() => setTimeWindow(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  timeWindow === key
                    ? "border-sky-300 bg-sky-50 text-sky-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-medium">Range:</span>
            <input
              type="time"
              value={fromTime}
              onChange={(e) => setFromTime(e.target.value)}
              aria-label="From time (UTC)"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
            <span>to</span>
            <input
              type="time"
              value={toTime}
              onChange={(e) => setToTime(e.target.value)}
              aria-label="To time (UTC)"
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-700 focus:border-sky-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Filter className="h-3.5 w-3.5" />
          <strong className="text-slate-800">{filtered.length}</strong> of {patrol.frames.length} frames
          <InfoTip text="Filter frames by keyword, object type, zone, source, time of day, or exact UTC clock range." />
        </span>
        {hasFilters && (
          <button
            onClick={() => {
              setSearch("");
              setObjectFilter("");
              setZoneFilter("");
              setSourceFilter("");
              setTimeWindow("");
              setFromTime("");
              setToTime("");
            }}
            className="font-semibold text-sky-600 hover:text-sky-700"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Chronological list */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            No frames match the current search or filters.
          </div>
        ) : (
          filtered.map((f) => {
            const imgSrc = mediaUrl(f.image_url);
            return (
              <div
                key={f.id}
                className="card card-hover flex flex-col gap-4 p-4 md:flex-row"
              >
                {imgSrc ? (
                  <img
                    src={imgSrc}
                    alt={`Frame ${f.frame_index + 1}`}
                    className="h-32 w-full shrink-0 rounded-md border border-slate-200 bg-slate-900 object-cover md:w-52"
                  />
                ) : (
                  <div className="flex h-24 w-full shrink-0 flex-col items-center justify-center rounded-md border border-slate-200 bg-slate-900 px-3 text-center text-slate-300 md:h-28 md:w-52">
                    <span className="font-mono text-[10px] uppercase tracking-widest text-sky-400">
                      FRM #{f.frame_index + 1} · {f.lighting}
                    </span>
                    <span className="mt-1 text-xs font-medium text-white">{formatLabel(f.zone)}</span>
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-900">
                        {formatTime(f.observed_at)} UTC
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {formatLabel(f.zone)}
                      </span>
                      <SourceBadge mode={f.source_mode} />
                      <RealFrameBadge isReal={f.is_real_frame} />
                    </div>
                    <button
                      onClick={() => onJumpToReplay(f.frame_index)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Play className="h-3 w-3" />
                      Replay Here
                    </button>
                  </div>

                  <p className="text-sm leading-relaxed text-slate-700">{f.scene_description}</p>

                  <div className="flex flex-wrap items-center gap-2">
                    {f.detections.map((d) => (
                      <span
                        key={d.id}
                        className="rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800"
                      >
                        {formatLabel(d.object_type)}: {d.activity}
                      </span>
                    ))}
                    {f.telemetry && (
                      <span className="ml-auto font-mono text-[11px] text-slate-400">
                        SIM TEL · alt {f.telemetry.altitude_m}m · bat {f.telemetry.battery_pct}%
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
