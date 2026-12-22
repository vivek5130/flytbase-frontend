import { AlertTriangle, Camera, Cpu, Database, Edit3, ShieldAlert } from "lucide-react";
import { MODE_META, SEVERITY_META } from "../lib/format";
import type { Severity, SourceMode } from "../types/api";
import { Tooltip } from "./Tooltip";

const MODE_TIP: Record<SourceMode, string> = {
  simulated: "Simulated patrol data generated for predictable testing. Not live drone footage.",
  vision_cached: "Pre-saved observations from real aerial surveillance footage. Replays with 0 API calls.",
  vision_live: "Freshly analysed by Google Gemini Vision from your uploaded video frames.",
  manual: "Manually typed scenario used to test the security alert rules.",
};

export function SourceBadge({ mode }: { mode: SourceMode }) {
  const meta = MODE_META[mode];
  const Icon =
    mode === "simulated" ? Cpu : mode === "vision_cached" ? Database : mode === "vision_live" ? Camera : Edit3;
  return (
    <Tooltip text={MODE_TIP[mode]}>
      <span
        className={`inline-flex cursor-help items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${meta.badgeClass}`}
      >
        <Icon className="h-3 w-3 shrink-0" />
        {meta.short}
      </span>
    </Tooltip>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  const meta = SEVERITY_META[severity];
  const Icon = severity === "critical" ? ShieldAlert : AlertTriangle;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${meta.badge}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      {meta.label}
    </span>
  );
}

export function RealFrameBadge({ isReal }: { isReal: boolean }) {
  return isReal ? (
    <Tooltip text="Actual JPEG frame extracted from an MP4/MOV video file using OpenCV.">
      <span className="inline-flex cursor-help items-center rounded-full border border-cyan-200 bg-cyan-50 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-800">
        REAL FRAME
      </span>
    </Tooltip>
  ) : (
    <Tooltip text="Text-based simulated frame with synthetic telemetry for fast testing.">
      <span className="inline-flex cursor-help items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
        SIMULATED
      </span>
    </Tooltip>
  );
}
