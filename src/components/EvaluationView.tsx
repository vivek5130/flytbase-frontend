import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, Loader2, XCircle } from "lucide-react";
import { api } from "../lib/api";
import type { EvaluationReport } from "../types/api";
import { EvaluationBarChart } from "./PatrolCharts";
import { InfoTip } from "./Tooltip";

export function EvaluationView() {
  const [report, setReport] = useState<EvaluationReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAllFrames, setShowAllFrames] = useState(false);

  useEffect(() => {
    api
      .evaluation()
      .then(setReport)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load accuracy report."))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="card flex items-center justify-center p-14 text-sm text-slate-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-600" /> Loading benchmark results...
      </div>
    );
  }
  if (error || !report) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
        {error || "Evaluation report unavailable."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Compact top summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card flex flex-col justify-between p-5 lg:col-span-2">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">{report.dataset_name}</h3>
            <InfoTip text={report.methodology_note} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Tested across <strong>{report.dataset_size_frames} frames</strong> with honest misses &amp; false alarms included.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <MiniStat label="Detection F1" value={`${(report.detection_metrics.f1 * 100).toFixed(1)}%`} tone="sky" />
            <MiniStat label="Alert F1" value={`${(report.alert_metrics.f1 * 100).toFixed(1)}%`} tone="emerald" />
            <MiniStat label="False Alarms" value={String(report.alert_metrics.fp)} tone="emerald" />
            <MiniStat label="Missed Alerts" value={String(report.alert_metrics.fn)} tone="emerald" />
          </div>
        </div>

        {/* Dwell accuracy card */}
        <div className="card p-5">
          <div className="flex items-center gap-1.5">
            <h4 className="text-sm font-bold text-slate-900">Dwell-Time Accuracy</h4>
            <InfoTip text="Compares how long our system estimated someone stayed vs. the true duration." />
          </div>
          <div className="mt-3 space-y-3">
            {report.dwell_time_accuracy.map((d) => (
              <div key={d.entity_signature} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs">
                <div className="font-mono font-semibold text-slate-800">{d.entity_signature}</div>
                <div className="mt-2 flex items-center justify-between text-slate-600">
                  <span>Expected: <strong className="font-mono">{d.expected_dwell_sec}s</strong></span>
                  <span>Got: <strong className="font-mono">{d.estimated_dwell_sec}s</strong></span>
                </div>
                <div className="mt-2 inline-flex items-center gap-1 font-semibold text-emerald-700">
                  {d.within_30s_tolerance ? (
                    <><CheckCircle2 className="h-3.5 w-3.5" /> Error: {d.absolute_error_sec}s (pass)</>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-rose-600">
                      <XCircle className="h-3.5 w-3.5" /> Error: {d.absolute_error_sec}s
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Visual comparison chart */}
      <EvaluationBarChart report={report} />

      {/* Honest limitations */}
      <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-amber-950">
          <AlertCircle className="h-4 w-4 text-amber-600" />
          Known Limitations
        </div>
        <ul className="mt-2 grid grid-cols-1 gap-1.5 text-xs leading-relaxed text-amber-900 md:grid-cols-2">
          {report.limitations.map((lim, i) => (
            <li key={i} className="flex items-start gap-2">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
              <span>{lim}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Expandable per-frame table */}
      <div className="card overflow-hidden">
        <button
          onClick={() => setShowAllFrames((v) => !v)}
          className="flex w-full items-center justify-between px-5 py-4 text-left transition hover:bg-slate-50"
        >
          <span className="text-sm font-bold text-slate-900">
            Frame-by-Frame Details ({report.frames.length} frames)
          </span>
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600">
            {showAllFrames ? "Hide" : "Show"}
            {showAllFrames ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {showAllFrames && (
          <div className="overflow-x-auto border-t border-slate-100 px-5 py-3 animate-fade-in">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-400">
                  <th className="pb-2 font-semibold">Frame</th>
                  <th className="pb-2 font-semibold">Zone</th>
                  <th className="pb-2 font-semibold">Expected</th>
                  <th className="pb-2 font-semibold">Predicted</th>
                  <th className="pb-2 font-semibold">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.frames.map((f) => (
                  <tr key={f.frame_id}>
                    <td className="py-2 font-mono font-semibold text-slate-800">{f.frame_id}</td>
                    <td className="py-2 text-slate-600">{f.zone}</td>
                    <td className="py-2 text-slate-700">{f.ground_truth.join(", ") || "—"}</td>
                    <td className="py-2 text-slate-700">{f.predicted.join(", ") || "—"}</td>
                    <td className="py-2">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          f.status === "exact_match"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : f.status === "missed"
                            ? "border-rose-200 bg-rose-50 text-rose-700"
                            : "border-amber-200 bg-amber-50 text-amber-800"
                        }`}
                      >
                        {f.status.replace("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: string; tone: "sky" | "emerald" }) {
  return (
    <div className={`rounded-xl p-3 ${tone === "sky" ? "bg-sky-50" : "bg-emerald-50"}`}>
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className={`mt-0.5 font-mono text-xl font-bold ${tone === "sky" ? "text-sky-700" : "text-emerald-700"}`}>
        {value}
      </div>
    </div>
  );
}
