import { useEffect, useState } from "react";
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Loader2,
  RefreshCw,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../lib/api";
import { formatTime } from "../lib/format";
import type { ObservabilitySummaryOut } from "../types/api";
import { InfoTip } from "./Tooltip";

export function ObservabilityView() {
  const [data, setData] = useState<ObservabilitySummaryOut | null>(null);
  const [opFilter, setOpFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const load = async (op: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.observability({ limit: 100, operation: op || undefined });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load LLM observability data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(opFilter);
  }, [opFilter]);

  const chartSeries = (data?.traces || [])
    .slice(0, 20)
    .reverse()
    .map((t, i) => ({
      idx: `#${i + 1}`,
      op: t.operation,
      time: formatTime(t.created_at),
      latency: Math.round(t.latency_ms),
      input: t.input_tokens,
      output: t.output_tokens,
    }));

  return (
    <div className="space-y-5">
      {/* Header controls */}
      <div className="card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          <Activity className="h-4 w-4 text-sky-600" />
          LLM Calls, Tokens &amp; Latency
          <InfoTip text="Real telemetry saved to Supabase PostgreSQL for every Gemini Vision frame, summary, and Ask AI call. Fallback calls report 0 LLM tokens honestly." />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={opFilter}
            onChange={(e) => setOpFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-sky-500 focus:outline-none"
          >
            <option value="">All Operations</option>
            <option value="qa">Ask AI (Q&amp;A)</option>
            <option value="summary">Summary</option>
            <option value="vision_frame">Vision Frame</option>
          </select>
          <button
            onClick={() => load(opFilter)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
      )}

      {loading && !data ? (
        <div className="card flex items-center justify-center p-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-sky-600" /> Loading LLM telemetry...
        </div>
      ) : data ? (
        <>
          {/* KPI Row */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi
              label="Total Calls"
              value={String(data.total_calls)}
              sub={`${data.gemini_calls} Gemini · ${data.fallback_calls} fallback · ${data.error_calls} err`}
              icon={Zap}
              tone="sky"
            />
            <Kpi
              label="Avg Latency"
              value={`${data.avg_latency_ms.toFixed(0)} ms`}
              sub={`p95: ${data.p95_latency_ms.toFixed(0)} ms`}
              icon={Clock}
              tone="indigo"
            />
            <Kpi
              label="Input Tokens"
              value={data.total_input_tokens.toLocaleString()}
              sub="Prompt + evidence context"
              icon={Coins}
              tone="emerald"
            />
            <Kpi
              label="Output Tokens"
              value={data.total_output_tokens.toLocaleString()}
              sub={`Total: ${data.total_tokens.toLocaleString()}`}
              icon={Coins}
              tone="amber"
            />
          </div>

          {/* Charts */}
          {chartSeries.length > 0 && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Latency (Recent Calls)</h3>
                  <span className="text-[11px] font-medium text-slate-400">ms</span>
                </div>
                <div className="mt-4 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartSeries} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="time" tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <ChartTooltip
                        contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", fontSize: "12px" }}
                        formatter={(v) => [`${v} ms`, "Latency"]}
                      />
                      <Bar dataKey="latency" fill="#6366f1" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="card p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">Input vs Output Tokens</h3>
                  <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-sky-500" /> In</span>
                    <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-500" /> Out</span>
                  </div>
                </div>
                <div className="mt-4 h-[210px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartSeries} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="time" tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 10.5, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <ChartTooltip
                        contentStyle={{ backgroundColor: "#fff", border: "1px solid #e2e8f0", borderRadius: "10px", fontSize: "12px" }}
                      />
                      <Bar dataKey="input" name="Input Tokens" stackId="tok" fill="#0ea5e9" maxBarSize={32} />
                      <Bar dataKey="output" name="Output Tokens" stackId="tok" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {/* Trace Log Table */}
          <div className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-bold text-slate-900">Recent Traces ({data.traces.length})</h3>
              <p className="text-xs text-slate-500">Click any row to inspect the exact context sent to the AI and its response.</p>
            </div>

            {data.traces.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">
                No LLM traces recorded yet. Ask a question in <strong>Ask AI</strong> or analyze a video to populate live telemetry!
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {data.traces.map((t) => {
                  const open = expandedId === t.id;
                  return (
                    <div key={t.id}>
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : t.id)}
                        className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-3 text-left text-xs transition hover:bg-slate-50"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              t.status === "ok"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                : t.status === "fallback"
                                ? "border-amber-200 bg-amber-50 text-amber-800"
                                : "border-rose-200 bg-rose-50 text-rose-700"
                            }`}
                          >
                            {t.status}
                          </span>
                          <span className="font-mono font-semibold text-slate-800">{t.operation}</span>
                          <span className="text-slate-500">{t.model}</span>
                          <span className="font-mono text-[11px] text-slate-400">{formatTime(t.created_at)} UTC</span>
                        </div>

                        <div className="flex items-center gap-4 font-mono text-[11.5px] text-slate-600">
                          <span>{t.latency_ms.toFixed(0)} ms</span>
                          <span>{t.input_tokens} in / {t.output_tokens} out</span>
                          {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
                        </div>
                      </button>

                      {open && (
                        <div className="space-y-3 border-t border-slate-100 bg-slate-50/70 px-5 py-4 text-[11.5px] animate-fade-in">
                          <div className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-slate-600">
                            <span>Trace: <strong className="text-slate-900">{t.id}</strong></span>
                            <span>Engine: <strong className="text-slate-900">{t.engine}</strong></span>
                            <span>Context size: <strong className="text-slate-900">{t.context_chars} chars</strong></span>
                            <span>Total tokens: <strong className="text-slate-900">{t.total_tokens}</strong></span>
                            {t.patrol_id && <span>Patrol: <strong className="text-slate-900">{t.patrol_id}</strong></span>}
                          </div>

                          {t.error_message && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                              Error: {t.error_message}
                            </div>
                          )}

                          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                            <div>
                              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                Context / Prompt Sent to AI
                              </div>
                              <pre className="smooth-scroll max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                                {t.context_preview || "(empty)"}
                              </pre>
                            </div>
                            <div>
                              <div className="mb-1 text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                                AI Response
                              </div>
                              <pre className="smooth-scroll max-h-56 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-slate-800">
                                {t.response_preview || "(empty)"}
                              </pre>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}

const KPI_TONES = {
  sky: "bg-sky-50 text-sky-600",
  indigo: "bg-indigo-50 text-indigo-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
};

function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: typeof Zap;
  tone: keyof typeof KPI_TONES;
}) {
  return (
    <div className="card flex items-center justify-between gap-3 p-5">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-slate-500">{label}</div>
        <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-900">{value}</div>
        <div className="mt-0.5 truncate text-[11px] text-slate-400">{sub}</div>
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${KPI_TONES[tone]}`}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
