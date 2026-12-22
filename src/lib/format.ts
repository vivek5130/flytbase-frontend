import type { Severity, SourceMode } from "../types/api";

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 19);
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(11, 16);
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const m = mins % 60;
    return `${hrs}h ${m}m`;
  }
  if (mins > 0 && rem > 0) return `${mins}m ${rem}s`;
  if (mins > 0) return `${mins}m`;
  return `${rem}s`;
}

export function formatLabel(slug: string): string {
  return slug
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const MODE_META: Record<SourceMode, { label: string; short: string; badgeClass: string }> = {
  simulated: {
    label: "Simulated Patrol",
    short: "SIMULATED",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
  vision_cached: {
    label: "Cached AI Vision Demo",
    short: "CACHED VISION",
    badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  vision_live: {
    label: "Fresh Gemini Vision",
    short: "FRESH AI",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  manual: {
    label: "Manual Event Test",
    short: "MANUAL",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
  },
};

export const SEVERITY_META: Record<Severity, { label: string; badge: string; border: string; dot: string }> = {
  critical: {
    label: "CRITICAL",
    badge: "bg-red-50 text-red-700 border-red-200",
    border: "border-l-red-600",
    dot: "bg-red-600",
  },
  high: {
    label: "HIGH",
    badge: "bg-orange-50 text-orange-700 border-orange-200",
    border: "border-l-orange-500",
    dot: "bg-orange-500",
  },
  medium: {
    label: "MEDIUM",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    border: "border-l-amber-500",
    dot: "bg-amber-500",
  },
  low: {
    label: "LOW",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    border: "border-l-slate-400",
    dot: "bg-slate-400",
  },
};
