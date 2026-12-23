import { useState } from "react";
import { Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { formatLabel } from "../lib/format";
import type { BuiltinRuleMeta, CustomRuleSpec, RuleConfig, Severity } from "../types/api";
import { InfoTip } from "./Tooltip";

const OBJECT_OPTIONS = ["any", "person", "vehicle", "pickup_truck", "sedan", "suv", "van", "bicycle"];
const ZONE_OPTIONS = [
  "any",
  "main_gate",
  "driveway",
  "parking_lot",
  "garage",
  "warehouse_yard",
  "loading_bay",
  "north_fence",
  "perimeter",
  "restricted_storage",
  "fuel_depot",
  "server_annex",
];
const ACTIVITY_OPTIONS = [
  "any",
  "loitering",
  "standing",
  "walking",
  "entering_gate",
  "approaching_gate",
  "parked",
  "driving_through",
];

interface RuleConfigPanelProps {
  value: RuleConfig;
  builtinRules: BuiltinRuleMeta[];
  onChange: (next: RuleConfig) => void;
  onApplyToPatrol?: () => void;
  applying?: boolean;
  defaultOpen?: boolean;
  compact?: boolean;
}

/**
 * Reusable rule manager: toggle built-in rules on/off, add custom rules, and delete rules.
 * Used both when uploading a video and when re-evaluating an existing patrol without API calls.
 */
export function RuleConfigPanel({
  value,
  builtinRules,
  onChange,
  onApplyToPatrol,
  applying = false,
  defaultOpen = false,
  compact = false,
}: RuleConfigPanelProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [adding, setAdding] = useState(false);

  const [name, setName] = useState("");
  const [objType, setObjType] = useState("person");
  const [zone, setZone] = useState("driveway");
  const [timeScope, setTimeScope] = useState<"any" | "night" | "day">("night");
  const [activity, setActivity] = useState("any");
  const [keyword, setKeyword] = useState("");
  const [severity, setSeverity] = useState<Severity>("high");

  const activeCount = value.enabled_rules.length + value.custom_rules.filter((r) => r.enabled).length;

  const toggleBuiltin = (ruleId: string) => {
    const exists = value.enabled_rules.includes(ruleId);
    const nextEnabled = exists
      ? value.enabled_rules.filter((id) => id !== ruleId)
      : [...value.enabled_rules, ruleId];
    onChange({ ...value, enabled_rules: nextEnabled });
  };

  const addCustomRule = () => {
    const cleanName = name.trim();
    if (!cleanName) return;
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 24);
    const id = `${slug || "rule"}_${Date.now().toString(36).slice(-4)}`;
    const spec: CustomRuleSpec = {
      id,
      name: cleanName,
      object_type: objType,
      zone,
      time_scope: timeScope,
      activity,
      keyword: keyword.trim() || null,
      severity,
      enabled: true,
    };
    onChange({ ...value, custom_rules: [...value.custom_rules, spec] });
    setName("");
    setKeyword("");
    setAdding(false);
  };

  const removeCustomRule = (ruleId: string) => {
    onChange({ ...value, custom_rules: value.custom_rules.filter((r) => r.id !== ruleId) });
  };

  const toggleCustomRule = (ruleId: string) => {
    onChange({
      ...value,
      custom_rules: value.custom_rules.map((r) => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r)),
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 hover:text-sky-700"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-sky-600" />
          Alert Rules ({activeCount}/{builtinRules.length + value.custom_rules.length} active)
        </button>

        <div className="flex items-center gap-2">
          <InfoTip text="Toggle built-in rules on/off or add your own custom rules before uploading or re-running on the current patrol." />
          {onApplyToPatrol && (
            <button
              type="button"
              disabled={applying}
              onClick={onApplyToPatrol}
              className="rounded-lg bg-sky-600 px-3 py-1 text-[11px] font-semibold text-white transition hover:bg-sky-700 disabled:opacity-50"
            >
              {applying ? "Applying..." : "Apply Rules"}
            </button>
          )}
        </div>
      </div>

      {/* Compact preview list of active rules when collapsed */}
      {!open && activeCount > 0 && (
        <div className="flex flex-wrap gap-1.5 border-t border-slate-200/70 px-3.5 py-2">
          {builtinRules
            .filter((r) => value.enabled_rules.includes(r.id))
            .map((r) => (
              <span
                key={r.id}
                className="rounded-full border border-sky-200 bg-white px-2 py-0.5 text-[10.5px] font-medium text-sky-800"
              >
                {r.name}
              </span>
            ))}
          {value.custom_rules
            .filter((r) => r.enabled)
            .map((r) => (
              <span
                key={r.id}
                className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10.5px] font-medium text-violet-800"
              >
                {r.name}
              </span>
            ))}
        </div>
      )}

      {open && (
        <div className={`space-y-3 border-t border-slate-200/80 bg-white ${compact ? "p-3" : "p-4"} rounded-b-xl animate-fade-in`}>
          {/* Built-in rules checkboxes */}
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {builtinRules.map((r) => {
              const checked = value.enabled_rules.includes(r.id);
              return (
                <label
                  key={r.id}
                  className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                    checked ? "border-sky-200 bg-sky-50/50" : "border-slate-200 bg-white opacity-70"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleBuiltin(r.id)}
                    className="mt-0.5 accent-sky-600"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="truncate font-semibold text-slate-900">{r.name}</span>
                      <span className="shrink-0 font-mono text-[9.5px] uppercase text-slate-400">
                        {r.default_severity}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-slate-500">{r.description}</div>
                  </div>
                </label>
              );
            })}
          </div>

          {/* Custom rules list */}
          {value.custom_rules.length > 0 && (
            <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
              <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                Custom Rules
              </div>
              {value.custom_rules.map((r) => (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-violet-200 bg-violet-50/40 px-3 py-2 text-xs"
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={r.enabled}
                      onChange={() => toggleCustomRule(r.id)}
                      className="accent-violet-600"
                    />
                    <span className="truncate font-semibold text-slate-900">{r.name}</span>
                    <span className="hidden truncate font-mono text-[10.5px] text-slate-500 sm:inline">
                      {r.object_type} · {r.zone} · {r.time_scope}
                      {r.keyword ? ` · "${r.keyword}"` : ""}
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold uppercase text-violet-700">
                      {r.severity}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCustomRule(r.id)}
                      className="rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`Remove rule ${r.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add custom rule inline form */}
          {!adding ? (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:border-violet-400 hover:bg-violet-50/40 hover:text-violet-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Custom Rule
            </button>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-violet-200 bg-violet-50/30 p-3 animate-fade-in">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Rule name (e.g. Headlights at Night)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none"
                />
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Keyword (optional, e.g. headlights, bmw)"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs focus:border-violet-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <select
                  value={objType}
                  onChange={(e) => setObjType(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  {OBJECT_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o === "any" ? "Any object" : formatLabel(o)}</option>
                  ))}
                </select>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  {ZONE_OPTIONS.map((z) => (
                    <option key={z} value={z}>{z === "any" ? "Any zone" : formatLabel(z)}</option>
                  ))}
                </select>
                <select
                  value={timeScope}
                  onChange={(e) => setTimeScope(e.target.value as "any" | "night" | "day")}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="any">Any time</option>
                  <option value="night">Night only</option>
                  <option value="day">Day only</option>
                </select>
                <select
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                >
                  {ACTIVITY_OPTIONS.map((a) => (
                    <option key={a} value={a}>{a === "any" ? "Any action" : formatLabel(a)}</option>
                  ))}
                </select>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="rounded-lg px-3 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!name.trim()}
                  onClick={addCustomRule}
                  className="rounded-lg bg-violet-600 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-700 disabled:opacity-50"
                >
                  Save Rule
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
