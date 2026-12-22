import { useMemo } from "react";
import { formatLabel } from "../lib/format";
import type { AlertOut, FrameOut } from "../types/api";
import { InfoTip } from "./Tooltip";

interface TelemetryMapProps {
  frames: FrameOut[];
  cursor: number;
  alerts: AlertOut[];
}

const ZONE_LAYOUT: Record<string, { x: number; y: number; w: number; h: number; label: string; restricted?: boolean }> = {
  north_fence: { x: 20, y: 12, w: 260, h: 18, label: "NORTH FENCE" },
  warehouse_yard: { x: 24, y: 42, w: 84, h: 52, label: "WAREHOUSE" },
  loading_bay: { x: 24, y: 102, w: 84, h: 32, label: "LOADING BAY" },
  restricted_storage: { x: 24, y: 142, w: 84, h: 36, label: "RESTRICTED", restricted: true },
  fuel_depot: { x: 118, y: 42, w: 62, h: 28, label: "FUEL DEPOT", restricted: true },
  driveway: { x: 118, y: 78, w: 62, h: 66, label: "DRIVEWAY" },
  main_gate: { x: 118, y: 152, w: 62, h: 26, label: "MAIN GATE" },
  garage: { x: 190, y: 42, w: 86, h: 48, label: "GARAGE" },
  parking_lot: { x: 190, y: 98, w: 86, h: 46, label: "PARKING LOT" },
  dock: { x: 190, y: 152, w: 86, h: 26, label: "DRONE DOCK" },
};

const ZONE_CENTER: Record<string, [number, number]> = {
  north_fence: [150, 21],
  warehouse_yard: [66, 68],
  loading_bay: [66, 118],
  restricted_storage: [66, 160],
  fuel_depot: [149, 56],
  server_annex: [108, 92],
  driveway: [149, 111],
  main_gate: [149, 165],
  garage: [233, 66],
  parking_lot: [233, 121],
  perimeter: [280, 100],
  dock: [233, 165],
};

export function TelemetryMap({ frames, cursor, alerts }: TelemetryMapProps) {
  const pathPoints = useMemo(() => {
    const upto = frames.slice(0, cursor + 1);
    return upto.map((f) => {
      const [bx, by] = ZONE_CENTER[f.zone] || [150, 100];
      const jitterX = Math.sin(f.frame_index * 1.1) * 8;
      const jitterY = Math.cos(f.frame_index * 0.9) * 6;
      return { x: bx + jitterX, y: by + jitterY, zone: f.zone, idx: f.frame_index };
    });
  }, [frames, cursor]);

  const currentPt = pathPoints[pathPoints.length - 1] || { x: 150, y: 100, zone: "perimeter", idx: 0 };
  const polyline = pathPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");

  const alertZones = useMemo(() => {
    const counts = new Map<string, string>();
    alerts.forEach((a) => {
      const existing = counts.get(a.zone);
      if (!existing || a.severity === "critical" || (a.severity === "high" && existing !== "critical")) {
        counts.set(a.zone, a.severity);
      }
    });
    return counts;
  }, [alerts]);

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <h3 className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-900">
          Flight Map
          <InfoTip text="Simplified top-down layout showing the drone's simulated path and where alerts occurred." />
        </h3>
        <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
          SIM MAP
        </span>
      </div>

      <svg
        viewBox="0 0 300 192"
        className="mt-3 w-full rounded-md border border-slate-200 bg-slate-950"
        role="img"
        aria-label="Simulated drone compound patrol flight path"
      >
        {/* Subtle perimeter border */}
        <rect x="10" y="8" width="280" height="176" rx="4" fill="#0f172a" stroke="#334155" strokeWidth="1" strokeDasharray="4 3" />

        {/* Compound zones */}
        {Object.entries(ZONE_LAYOUT).map(([key, z]) => {
          const isCurrent = frames[cursor]?.zone === key;
          const alertSev = alertZones.get(key);
          const stroke = alertSev === "critical"
            ? "#ef4444"
            : alertSev === "high"
            ? "#f97316"
            : isCurrent
            ? "#38bdf8"
            : z.restricted
            ? "#991b1b"
            : "#334155";
          const fill = isCurrent
            ? "rgba(56, 189, 248, 0.16)"
            : z.restricted
            ? "rgba(185, 28, 28, 0.14)"
            : "rgba(30, 41, 59, 0.7)";
          return (
            <g key={key}>
              <rect x={z.x} y={z.y} width={z.w} height={z.h} rx="2" fill={fill} stroke={stroke} strokeWidth={isCurrent ? 1.5 : 1} />
              <text
                x={z.x + z.w / 2}
                y={z.y + z.h / 2 + 3}
                textAnchor="middle"
                fill={isCurrent ? "#e0f2fe" : z.restricted ? "#fca5a5" : "#94a3b8"}
                fontSize="6.5"
                fontFamily="JetBrains Mono, monospace"
                fontWeight={isCurrent ? "700" : "500"}
              >
                {z.label}
              </text>
            </g>
          );
        })}

        {/* Flight path trail */}
        {pathPoints.length > 1 && (
          <polyline fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeDasharray="3 2" opacity="0.85" points={polyline} />
        )}

        {/* Alert zone markers */}
        {Array.from(alertZones.entries()).map(([zone, sev]) => {
          const [cx, cy] = ZONE_CENTER[zone] || [150, 100];
          const color = sev === "critical" ? "#ef4444" : sev === "high" ? "#f97316" : "#f59e0b";
          return (
            <g key={zone}>
              <circle cx={cx + 18} cy={cy - 10} r="5.5" fill={color} opacity="0.28" />
              <circle cx={cx + 18} cy={cy - 10} r="2.8" fill={color} />
            </g>
          );
        })}

        {/* Active drone reticle */}
        <circle cx={currentPt.x} cy={currentPt.y} r="7" fill="rgba(56, 189, 248, 0.25)" />
        <circle cx={currentPt.x} cy={currentPt.y} r="3.2" fill="#38bdf8" stroke="#f8fafc" strokeWidth="1.2" />
      </svg>

      <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
        <span>
          Active: <strong className="text-slate-800">{formatLabel(frames[cursor]?.zone || "perimeter")}</strong>
        </span>
        <span className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-400" /> Drone
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-orange-500" /> Alert
          </span>
        </span>
      </div>
    </div>
  );
}
