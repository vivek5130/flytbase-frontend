import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatLabel, formatShortTime } from "../lib/format";
import type { EvaluationReport, PatrolDetailOut } from "../types/api";
import { InfoTip } from "./Tooltip";

const PIE_COLORS = ["#0284c7", "#0d9488", "#6366f1", "#f59e0b", "#ec4899", "#64748b"];

export function PatrolChartsRow({ patrol }: { patrol: PatrolDetailOut }) {
  // Timeline series: sightings & alerts per frame
  const timelineData = patrol.frames.map((f) => {
    const frameAlerts = patrol.alerts.filter((a) => a.supporting_frame_ids.includes(f.id)).length;
    return {
      time: formatShortTime(f.observed_at),
      label: `Frame ${f.frame_index + 1} (${formatLabel(f.zone)})`,
      sightings: f.detections.length,
      alerts: frameAlerts,
    };
  });

  // Object breakdown donut data
  const breakdown = patrol.stats?.object_breakdown || {};
  const pieData = Object.entries(breakdown).map(([name, value]) => ({
    name: formatLabel(name),
    value,
  }));
  const totalSightings = pieData.reduce((acc, d) => acc + d.value, 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Activity over time */}
      <div className="card p-5 lg:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <h3 className="text-sm font-bold text-slate-900">Activity Over Time</h3>
            <InfoTip text="Shows how many objects were spotted (blue) and alerts fired (amber) at each moment of the patrol." />
          </div>
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sky-500" /> Sightings
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Alerts
            </span>
          </div>
        </div>

        <div className="mt-4 h-[210px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timelineData} margin={{ top: 6, right: 12, left: -24, bottom: 0 }}>
              <defs>
                <linearGradient id="skyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="roseFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="time"
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: "10px",
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
                  fontSize: "12px",
                }}
                labelFormatter={(_, payload) => payload?.[0]?.payload?.label || ""}
              />
              <Area
                type="monotone"
                dataKey="sightings"
                name="Sightings"
                stroke="#0284c7"
                strokeWidth={2}
                fill="url(#skyFill)"
              />
              <Area
                type="monotone"
                dataKey="alerts"
                name="Alerts"
                stroke="#e11d48"
                strokeWidth={2}
                fill="url(#roseFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* What was spotted donut */}
      <div className="card p-5">
        <div className="flex items-center gap-1.5">
          <h3 className="text-sm font-bold text-slate-900">What Was Spotted</h3>
          <InfoTip text="Breakdown of every detected person, vehicle, or bicycle across all frames." />
        </div>

        {pieData.length === 0 ? (
          <div className="flex h-[210px] items-center justify-center text-xs text-slate-400">
            No objects spotted in this patrol.
          </div>
        ) : (
          <div className="mt-2 flex h-[210px] flex-col items-center justify-center">
            <div className="h-[150px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={44}
                    outerRadius={66}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {pieData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#ffffff",
                      border: "1px solid #e2e8f0",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-1 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px] font-medium text-slate-600">
              {pieData.map((d, i) => (
                <span key={d.name} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                  />
                  {d.name} <span className="font-mono text-slate-400">{d.value}</span>
                </span>
              ))}
              {totalSightings > 0 && (
                <span className="w-full text-center text-[10.5px] text-slate-400">
                  {totalSightings} total sighting{totalSightings === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function EvaluationBarChart({ report }: { report: EvaluationReport }) {
  const data = [
    {
      metric: "Precision",
      Detection: Number((report.detection_metrics.precision * 100).toFixed(1)),
      Alerts: Number((report.alert_metrics.precision * 100).toFixed(1)),
    },
    {
      metric: "Recall",
      Detection: Number((report.detection_metrics.recall * 100).toFixed(1)),
      Alerts: Number((report.alert_metrics.recall * 100).toFixed(1)),
    },
    {
      metric: "F1 Score",
      Detection: Number((report.detection_metrics.f1 * 100).toFixed(1)),
      Alerts: Number((report.alert_metrics.f1 * 100).toFixed(1)),
    },
  ];

  return (
    <div className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <h4 className="text-sm font-bold text-slate-900">Benchmark Scores (%)</h4>
          <InfoTip text="Side-by-side comparison of object detection accuracy vs. rule-engine alert accuracy on 24 manually labelled frames." />
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-sky-500" /> Detection
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" /> Alerts
          </span>
        </div>
      </div>
      <div className="mt-4 h-[230px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={8} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="metric" tick={{ fontSize: 12, fill: "#475569" }} axisLine={false} tickLine={false} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
            <Tooltip
              formatter={(v) => `${v}%`}
              contentStyle={{
                backgroundColor: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: "10px",
                fontSize: "12px",
              }}
            />
            <Bar dataKey="Detection" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={44} />
            <Bar dataKey="Alerts" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={44} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
