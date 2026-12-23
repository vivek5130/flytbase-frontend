export type SourceMode = "simulated" | "vision_cached" | "vision_live" | "manual";
export type Severity = "low" | "medium" | "high" | "critical";
export type Lighting = "day" | "dusk" | "night";

export interface TelemetryOut {
  id: string;
  patrol_id: string;
  frame_id: string;
  timestamp_sec: number;
  recorded_at: string;
  latitude: number;
  longitude: number;
  altitude_m: number;
  battery_pct: number;
  speed_mps: number;
  heading_deg: number;
  zone: string;
  is_simulated: boolean;
}

export interface DetectionOut {
  id: string;
  patrol_id: string;
  frame_id: string;
  observed_at: string;
  object_type: string;
  attributes: Record<string, unknown>;
  activity: string;
  description: string;
  zone: string;
  confidence: number | null;
  source_mode: SourceMode;
  frame_ref: string;
  signature_key: string;
}

export interface FrameOut {
  id: string;
  patrol_id: string;
  frame_index: number;
  timestamp_sec: number;
  observed_at: string;
  zone: string;
  scene_description: string;
  image_url: string | null;
  is_real_frame: boolean;
  source_mode: SourceMode;
  provenance_label: string;
  lighting: Lighting;
  telemetry: TelemetryOut | null;
  detections: DetectionOut[];
}

export interface EntityObservationOut {
  id: string;
  entity_id: string;
  detection_id: string;
  frame_id: string;
  observed_at: string;
  zone: string;
  match_basis: string;
  is_possible_match: boolean;
}

export interface EntityOut {
  id: string;
  patrol_id: string;
  object_type: string;
  display_label: string;
  signature_key: string;
  attributes: Record<string, unknown>;
  first_seen_at: string;
  last_seen_at: string;
  appearance_count: number;
  possible_repeat_visit: boolean;
  dwell_time_sec: number;
  match_confidence_note: string;
  zones: string[];
  frame_refs: string[];
  observations: EntityObservationOut[];
}

export interface AlertOut {
  id: string;
  patrol_id: string;
  rule_id: string;
  rule_name: string;
  severity: Severity;
  title: string;
  explanation: string;
  recommended_action: string;
  enrichment_note: string | null;
  triggered_at: string;
  zone: string;
  entity_id: string | null;
  supporting_frame_ids: string[];
  supporting_frame_refs: string[];
  context: Record<string, unknown>;
  source_mode: SourceMode;
  acknowledged: boolean;
}

export interface PatrolSummaryStats {
  total_frames: number;
  total_detections: number;
  unique_entities: number;
  possible_repeats: number;
  total_alerts: number;
  high_or_critical_alerts: number;
  zones_covered: string[];
  object_breakdown: Record<string, number>;
  severity_breakdown: Record<string, number>;
}

export interface PatrolOut {
  id: string;
  name: string;
  mode: SourceMode;
  scenario_key: string | null;
  source_label: string;
  video_filename: string | null;
  video_url: string | null;
  duration_sec: number;
  frame_count: number;
  status: "processing" | "ready" | "partial" | "failed";
  summary: string | null;
  summary_source: string | null;
  notes: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  stats: PatrolSummaryStats | null;
}

export interface PatrolDetailOut extends PatrolOut {
  frames: FrameOut[];
  entities: EntityOut[];
  alerts: AlertOut[];
}

export interface ScenarioInfo {
  key: string;
  name: string;
  description: string;
  expected_alerts: string;
  frame_count: number;
  duration_label: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  database_connected: boolean;
  database_error: string | null;
  gemini_configured: boolean;
  supabase_storage_configured: boolean;
  timestamp: string;
}

export interface BuiltinRuleMeta {
  id: string;
  name: string;
  description: string;
  default_severity: Severity;
}

export interface CustomRuleSpec {
  id: string;
  name: string;
  object_type: string;
  zone: string;
  time_scope: "any" | "night" | "day";
  activity: string;
  keyword?: string | null;
  severity: Severity;
  enabled: boolean;
}

export interface RuleConfig {
  night_start_hour: number;
  night_end_hour: number;
  loitering_threshold_sec: number;
  repeat_vehicle_min_gap_sec: number;
  restricted_zones: string[];
  enabled_rules: string[];
  custom_rules: CustomRuleSpec[];
}

export interface SystemLimits {
  max_video_size_mb: number;
  max_video_duration_sec: number;
  default_target_frames: number;
  max_extracted_frames: number;
  allowed_extensions: string[];
  gemini_configured: boolean;
  gemini_vision_model: string;
  supabase_storage_configured?: boolean;
  default_rules: RuleConfig;
  available_builtin_rules?: BuiltinRuleMeta[];
}

export interface LLMTraceOut {
  id: string;
  patrol_id: string | null;
  operation: "vision_frame" | "summary" | "qa";
  engine: "gemini" | "grounded_local_fallback";
  model: string;
  status: "ok" | "fallback" | "error";
  latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  context_chars: number;
  context_preview: string;
  response_preview: string;
  error_message: string | null;
  correlation_id: string | null;
  created_at: string;
}

export interface ObservabilityBreakdownItem {
  operation: string;
  calls: number;
  avg_latency_ms: number;
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  error_count: number;
}

export interface ObservabilitySummaryOut {
  total_calls: number;
  gemini_calls: number;
  fallback_calls: number;
  error_calls: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  total_input_tokens: number;
  total_output_tokens: number;
  total_tokens: number;
  by_operation: ObservabilityBreakdownItem[];
  traces: LLMTraceOut[];
}

export interface AssistantResponse {
  patrol_id: string;
  answer: string;
  citations: string[];
  engine: "gemini" | "grounded_local_fallback";
  engine_label: string;
  evidence_count: number;
  trace?: LLMTraceOut | null;
}

export interface SummaryResponse {
  patrol_id: string;
  summary: string;
  engine: "gemini" | "grounded_local_fallback";
  engine_label: string;
  generated_at: string;
  trace?: LLMTraceOut | null;
}

export interface CustomEventResponse {
  patrol_id: string;
  frame: FrameOut;
  detections: DetectionOut[];
  entities_affected: EntityOut[];
  alerts_triggered: AlertOut[];
  rule_notes: string[];
}

export interface EvaluationMetricSet {
  tp: number;
  fp: number;
  fn: number;
  precision: number;
  recall: number;
  f1: number;
}

export interface EvaluationReport {
  dataset_name: string;
  dataset_size_frames: number;
  methodology_note: string;
  detection_metrics: EvaluationMetricSet;
  alert_metrics: EvaluationMetricSet;
  expected_alerts: Array<{ rule_id: string; zone: string; note: string }>;
  triggered_alerts: Array<{
    rule_id: string;
    severity: Severity;
    zone: string;
    title: string;
    supporting_frame_refs: string[];
  }>;
  dwell_time_accuracy: Array<{
    entity_signature: string;
    expected_dwell_sec: number;
    estimated_dwell_sec: number;
    absolute_error_sec: number;
    within_30s_tolerance: boolean;
  }>;
  entities_correlated: Array<{
    display_label: string;
    appearance_count: number;
    possible_repeat_visit: boolean;
    dwell_time_sec: number;
  }>;
  limitations: string[];
  frames: Array<{
    frame_id: string;
    zone: string;
    lighting: Lighting;
    ground_truth: string[];
    predicted: string[];
    status: "exact_match" | "missed" | "false_alarm";
    note: string;
  }>;
}
