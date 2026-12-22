import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BatteryCharging,
  Compass,
  Gauge,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { mediaUrl } from "../lib/api";
import { formatLabel, formatTime, SEVERITY_META } from "../lib/format";
import type { PatrolDetailOut } from "../types/api";
import { RealFrameBadge, SeverityBadge, SourceBadge } from "./Badges";
import { TelemetryMap } from "./TelemetryMap";
import { InfoTip } from "./Tooltip";

interface ReplayViewProps {
  patrol: PatrolDetailOut;
  initialFrameIndex?: number;
  onInspectAlerts: () => void;
}

export function ReplayView({ patrol, initialFrameIndex = 0, onInspectAlerts }: ReplayViewProps) {
  const frames = patrol.frames;
  const [cursor, setCursor] = useState(Math.min(initialFrameIndex, Math.max(0, frames.length - 1)));
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1400);

  useEffect(() => {
    setCursor(Math.min(initialFrameIndex, Math.max(0, frames.length - 1)));
    setPlaying(false);
  }, [patrol.id, initialFrameIndex, frames.length]);

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const timer = window.setInterval(() => {
      setCursor((prev) => {
        if (prev + 1 >= frames.length) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [playing, speedMs, frames.length]);

  const currentFrame = frames[cursor];
  const revealedAlerts = useMemo(() => {
    if (!currentFrame) return [];
    const cutoff = new Date(currentFrame.observed_at).getTime();
    return patrol.alerts.filter((a) => new Date(a.triggered_at).getTime() <= cutoff);
  }, [currentFrame, patrol.alerts]);

  if (!currentFrame) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
        No frames available for replay in this patrol.
      </div>
    );
  }

  const tel = currentFrame.telemetry;
  const imgSrc = mediaUrl(currentFrame.image_url);
  const progressPct = frames.length > 1 ? (cursor / (frames.length - 1)) * 100 : 100;

  return (
    <div className="space-y-4">
      {/* Concise simulated-playback banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-2.5 text-xs font-medium text-amber-900">
        <span className="inline-flex items-center gap-1.5">
          Simulated Playback — replaying saved frames in order
          <InfoTip text="Plays back stored frames and simulated GPS step by step. This is not connected to a live flying drone." />
        </span>
        <div className="flex items-center gap-2">
          <SourceBadge mode={currentFrame.source_mode} />
          <RealFrameBadge isReal={currentFrame.is_real_frame} />
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {/* Left: Viewer + controls */}
        <div className="space-y-4 xl:col-span-2">
          <div className="card overflow-hidden">
            {/* Frame viewport */}
            <div className="relative aspect-video w-full bg-slate-950">
              {imgSrc ? (
                <img
                  src={imgSrc}
                  alt={`Frame ${currentFrame.frame_index + 1} at ${currentFrame.zone}`}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center text-slate-200">
                  <div className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 font-mono text-[11px] uppercase tracking-widest text-sky-400">
                    Simulated Frame #{currentFrame.frame_index + 1} · {currentFrame.lighting.toUpperCase()}
                  </div>
                  <div className="mt-4 text-lg font-semibold text-white">{formatLabel(currentFrame.zone)}</div>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
                    {currentFrame.scene_description}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {currentFrame.detections.length > 0 ? (
                      currentFrame.detections.map((d) => (
                        <span
                          key={d.id}
                          className="rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono text-xs text-sky-200"
                        >
                          {formatLabel(d.object_type)} · {d.activity}
                        </span>
                      ))
                    ) : (
                      <span className="rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-xs text-slate-400">
                        No objects detected
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Subtle timestamp overlay */}
              <div className="absolute left-3 top-3 flex items-center gap-2 rounded bg-slate-950/80 px-2.5 py-1 font-mono text-[11px] text-white">
                <span>FRM {currentFrame.frame_index + 1}/{frames.length}</span>
                <span className="text-slate-400">|</span>
                <span>{formatTime(currentFrame.observed_at)} UTC</span>
                <span className="text-slate-400">|</span>
                <span>t+{currentFrame.timestamp_sec.toFixed(1)}s</span>
              </div>
            </div>

            {/* Playback controls */}
            <div className="space-y-3 border-t border-slate-200 p-4">
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, frames.length - 1)}
                  value={cursor}
                  onChange={(e) => {
                    setPlaying(false);
                    setCursor(Number(e.target.value));
                  }}
                  className="h-1.5 w-full cursor-pointer accent-sky-600"
                />
                <span className="w-12 text-right font-mono text-xs text-slate-500">{Math.round(progressPct)}%</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCursor(0);
                    }}
                    className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                    title="Reset to start"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCursor((c) => Math.max(0, c - 1));
                    }}
                    disabled={cursor === 0}
                    className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Previous frame"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (cursor + 1 >= frames.length && !playing) setCursor(0);
                      setPlaying((p) => !p);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-sky-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                  >
                    {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    {playing ? "Pause" : cursor + 1 >= frames.length ? "Replay" : "Play"}
                  </button>
                  <button
                    onClick={() => {
                      setPlaying(false);
                      setCursor((c) => Math.min(frames.length - 1, c + 1));
                    }}
                    disabled={cursor + 1 >= frames.length}
                    className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Next frame"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span>Speed:</span>
                  {[
                    { label: "0.5×", ms: 2400 },
                    { label: "1×", ms: 1400 },
                    { label: "2×", ms: 700 },
                  ].map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => setSpeedMs(opt.ms)}
                      className={`rounded border px-2 py-0.5 font-mono text-[11px] ${
                        speedMs === opt.ms
                          ? "border-sky-500 bg-sky-50 font-semibold text-sky-700"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Current Frame Description & Observations */}
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                Frame #{currentFrame.frame_index + 1} · {formatLabel(currentFrame.zone)}
              </h3>
              <span className="text-xs text-slate-500">{currentFrame.provenance_label}</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-slate-700">{currentFrame.scene_description}</p>

            <div className="mt-3 space-y-2">
              {currentFrame.detections.length === 0 ? (
                <p className="rounded bg-slate-50 px-3 py-2 text-xs text-slate-500">
                  No objects of interest recorded in this frame.
                </p>
              ) : (
                currentFrame.detections.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold text-slate-900">{formatLabel(d.object_type)}</span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-mono text-slate-600">{d.activity}</span>
                      <p className="mt-0.5 text-slate-600">{d.description}</p>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[11px] text-slate-500">
                      <span>{d.frame_ref}</span>
                      {d.confidence !== null && (
                        <span className="rounded bg-white px-1.5 py-0.5 border border-slate-200">
                          {Math.round(d.confidence * 100)}%
                        </span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Right: Synchronized Telemetry HUD + Compound Map + Live Alerts */}
        <div className="space-y-4">
          <TelemetryMap frames={frames} cursor={cursor} alerts={revealedAlerts} />

          <div className="card p-4">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
                Drone Stats
                <InfoTip text="Simulated GPS coordinates, height, speed, heading, and battery synced to this frame's timestamp." />
              </h3>
              <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                SIM
              </span>
            </div>
            {tel ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                <TelemetryMetric icon={MapPin} label="Latitude" value={tel.latitude.toFixed(5)} />
                <TelemetryMetric icon={MapPin} label="Longitude" value={tel.longitude.toFixed(5)} />
                <TelemetryMetric icon={Gauge} label="Altitude" value={`${tel.altitude_m.toFixed(1)} m`} />
                <TelemetryMetric icon={BatteryCharging} label="Battery" value={`${tel.battery_pct.toFixed(1)}%`} />
                <TelemetryMetric icon={Gauge} label="Speed" value={`${tel.speed_mps.toFixed(1)} m/s`} />
                <TelemetryMetric icon={Compass} label="Heading" value={`${tel.heading_deg.toFixed(0)}°`} />
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500">Telemetry unavailable for this frame.</p>
            )}
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <AlertTriangle className="h-4 w-4 text-orange-500" />
                Alerts ({revealedAlerts.length}/{patrol.alerts.length})
              </h3>
              {patrol.alerts.length > 0 && (
                <button
                  onClick={onInspectAlerts}
                  className="text-xs font-medium text-sky-600 hover:text-sky-700"
                >
                  Open Center
                </button>
              )}
            </div>
            <div className="smooth-scroll mt-3 max-h-80 space-y-2 overflow-y-auto pr-1">
              {revealedAlerts.length === 0 ? (
                <p className="rounded bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                  No alerts fired up to {formatTime(currentFrame.observed_at)} UTC.
                </p>
              ) : (
                revealedAlerts.map((a) => (
                  <div
                    key={a.id}
                    className={`rounded-md border border-slate-200 border-l-4 bg-white p-3 ${
                      SEVERITY_META[a.severity].border
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={a.severity} />
                      <span className="font-mono text-[11px] text-slate-500">{formatTime(a.triggered_at)}</span>
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-slate-900">{a.title}</div>
                    <div className="mt-1 font-mono text-[10px] text-slate-500">
                      Rule: {a.rule_id} · Evidence: {a.supporting_frame_refs.join(", ")}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function TelemetryMetric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof MapPin;
  label: string;
  value: string;
}) {
  return (
    <div className="rounded-md border border-slate-100 bg-slate-50 px-2.5 py-2">
      <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-slate-500">
        <Icon className="h-3 w-3 text-slate-400" />
        {label}
      </div>
      <div className="mt-0.5 font-mono text-xs font-semibold text-slate-900">{value}</div>
    </div>
  );
}
