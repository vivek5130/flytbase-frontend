import { useMemo, useState } from "react";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { mediaUrl } from "../lib/api";
import { formatLabel, formatTime, SEVERITY_META } from "../lib/format";
import type { AlertOut, BuiltinRuleMeta, PatrolDetailOut, RuleConfig, Severity } from "../types/api";
import { SeverityBadge } from "./Badges";
import { RuleConfigPanel } from "./RuleConfigPanel";
import { InfoTip } from "./Tooltip";

interface AlertsViewProps {
  patrol: PatrolDetailOut;
  ruleConfig: RuleConfig | null;
  builtinRules: BuiltinRuleMeta[];
  onRuleConfigChange: (next: RuleConfig) => void;
  onApplyRules: (cfg: RuleConfig) => void;
  applyingRules?: boolean;
  onAckAlert: (alertId: string, ack: boolean) => void;
}

export function AlertsView({
  patrol,
  ruleConfig,
  builtinRules,
  onRuleConfigChange,
  onApplyRules,
  applyingRules = false,
  onAckAlert,
}: AlertsViewProps) {
  const [sevFilter, setSevFilter] = useState<string>("");

  const frameMap = useMemo(() => {
    const map = new Map<string, (typeof patrol.frames)[number]>();
    patrol.frames.forEach((f) => map.set(f.id, f));
    return map;
  }, [patrol.frames]);

  const filtered: AlertOut[] = useMemo(() => {
    if (!sevFilter) return patrol.alerts;
    return patrol.alerts.filter((a) => a.severity === (sevFilter as Severity));
  }, [patrol.alerts, sevFilter]);

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <ShieldCheck className="h-4 w-4 text-sky-600" />
          <span>Rule-based alerts only</span>
          <InfoTip text="Every alert comes from deterministic Python rules (built-in + your custom rules). AI never invents alerts on its own." />
        </div>
        <select
          value={sevFilter}
          onChange={(e) => setSevFilter(e.target.value)}
          className="rounded-md border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 focus:border-sky-500 focus:outline-none"
        >
          <option value="">All Severities ({patrol.alerts.length})</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </div>

      {ruleConfig && builtinRules.length > 0 && (
        <RuleConfigPanel
          value={ruleConfig}
          builtinRules={builtinRules}
          onChange={onRuleConfigChange}
          onApplyToPatrol={() => onApplyRules(ruleConfig)}
          applying={applyingRules}
          defaultOpen
        />
      )}

      {filtered.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
          <h3 className="mt-2 text-sm font-semibold text-slate-900">No Alerts Triggered</h3>
          <p className="mt-1 text-xs text-slate-500">
            Observed activity remained within all configured deterministic rule thresholds.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a) => {
            const thumbs = a.supporting_frame_ids
              .map((fid) => frameMap.get(fid))
              .filter((f): f is NonNullable<typeof f> => Boolean(f && f.image_url));

            return (
              <div
                key={a.id}
                className={`card card-hover border-l-4 p-5 ${
                  SEVERITY_META[a.severity].border
                } ${a.acknowledged ? "opacity-70" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={a.severity} />
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                        {a.rule_id}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {formatTime(a.triggered_at)} UTC · {formatLabel(a.zone)}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{a.title}</h3>
                  </div>

                  <button
                    onClick={() => onAckAlert(a.id, !a.acknowledged)}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition ${
                      a.acknowledged
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {a.acknowledged ? "Acknowledged" : "Acknowledge"}
                  </button>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div className="rounded-md border border-slate-100 bg-slate-50 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                      Explanation
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{a.explanation}</p>
                  </div>
                  <div className="rounded-md border border-sky-100 bg-sky-50/50 p-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700">
                      Recommended Operator Action
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700">{a.recommended_action}</p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500">Supporting Frames:</span>
                  {a.supporting_frame_refs.map((ref) => (
                    <span
                      key={ref}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] text-slate-700"
                    >
                      {ref}
                    </span>
                  ))}
                </div>

                {thumbs.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {thumbs.slice(0, 4).map((f) => {
                      const src = mediaUrl(f.image_url);
                      if (!src) return null;
                      return (
                        <figure key={f.id} className="overflow-hidden rounded border border-slate-200">
                          <img src={src} alt={`Evidence frame ${f.frame_index + 1}`} className="h-20 w-36 object-cover" />
                          <figcaption className="bg-slate-900 px-1.5 py-0.5 font-mono text-[9px] text-slate-200">
                            #{f.frame_index + 1} · {formatTime(f.observed_at)}
                          </figcaption>
                        </figure>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
