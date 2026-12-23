import type {
  AlertOut,
  AssistantResponse,
  CustomEventResponse,
  EvaluationReport,
  FrameOut,
  HealthResponse,
  ObservabilitySummaryOut,
  PatrolDetailOut,
  PatrolOut,
  RuleConfig,
  ScenarioInfo,
  SummaryResponse,
  SystemLimits,
} from "../types/api";

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") || "";

export class ApiClientError extends Error {
  code: string;
  hint?: string;
  correlationId?: string;
  status: number;

  constructor(message: string, status: number, code = "REQUEST_ERROR", hint?: string, correlationId?: string) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.hint = hint;
    this.correlationId = correlationId;
  }
}

export function mediaUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null;
  if (pathOrUrl.startsWith("http://") || pathOrUrl.startsWith("https://")) return pathOrUrl;
  return `${API_BASE}${pathOrUrl}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(init?.headers || {}),
      },
    });
  } catch {
    throw new ApiClientError(
      "Could not reach the SkySentinel backend API. Ensure the FastAPI server is running.",
      0,
      "NETWORK_ERROR",
      "Check that uvicorn is running on port 8000 or verify VITE_API_BASE_URL."
    );
  }

  if (!res.ok) {
    let payload: { error?: string; code?: string; hint?: string; correlation_id?: string } = {};
    try {
      payload = await res.json();
    } catch {
      // Non-JSON error fallback
    }
    throw new ApiClientError(
      payload.error || `Request failed with status ${res.status}.`,
      res.status,
      payload.code || "HTTP_ERROR",
      payload.hint,
      payload.correlation_id || res.headers.get("X-Correlation-ID") || undefined
    );
  }

  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>("/api/health"),
  limits: () => request<SystemLimits>("/api/config/limits"),
  scenarios: () => request<ScenarioInfo[]>("/api/scenarios"),
  listPatrols: () => request<PatrolOut[]>("/api/patrols"),
  getPatrol: (id: string) => request<PatrolDetailOut>(`/api/patrols/${encodeURIComponent(id)}`),
  deletePatrol: (id: string) => request<{ deleted: boolean }>(`/api/patrols/${encodeURIComponent(id)}`, { method: "DELETE" }),

  loadSimulated: (scenarioKey: string) =>
    request<PatrolDetailOut>("/api/patrols/simulate", {
      method: "POST",
      body: JSON.stringify({ scenario_key: scenarioKey }),
    }),

  loadVisionDemo: () =>
    request<PatrolDetailOut>("/api/patrols/vision-demo", {
      method: "POST",
    }),

  uploadVideo: (file: File, targetFrames: number, patrolName?: string, ruleConfig?: RuleConfig) => {
    const form = new FormData();
    form.append("file", file);
    form.append("target_frames", String(targetFrames));
    if (patrolName?.trim()) form.append("patrol_name", patrolName.trim());
    if (ruleConfig) form.append("rule_config_json", JSON.stringify(ruleConfig));
    return request<PatrolDetailOut>("/api/patrols/vision-upload", {
      method: "POST",
      body: form,
    });
  },

  applyRules: (patrolId: string, ruleConfig: RuleConfig) =>
    request<PatrolDetailOut>(`/api/patrols/${encodeURIComponent(patrolId)}/rules`, {
      method: "POST",
      body: JSON.stringify(ruleConfig),
    }),

  filterFrames: (patrolId: string, params: Record<string, string>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v.trim()) qs.set(k, v.trim());
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<FrameOut[]>(`/api/patrols/${encodeURIComponent(patrolId)}/frames${suffix}`);
  },

  ackAlert: (alertId: string, acknowledged: boolean) =>
    request<AlertOut>(`/api/alerts/${encodeURIComponent(alertId)}`, {
      method: "PATCH",
      body: JSON.stringify({ acknowledged }),
    }),

  submitCustomEvent: (payload: {
    patrol_id?: string | null;
    description: string;
    timestamp_iso: string;
    zone: string;
    object_type?: string;
    color?: string;
    activity?: string;
    dwell_hint_sec?: number;
  }) =>
    request<CustomEventResponse>("/api/events/custom", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  regenerateSummary: (patrolId: string) =>
    request<SummaryResponse>(`/api/patrols/${encodeURIComponent(patrolId)}/summary`, {
      method: "POST",
    }),

  askAssistant: (patrolId: string, question: string) =>
    request<AssistantResponse>(`/api/patrols/${encodeURIComponent(patrolId)}/ask`, {
      method: "POST",
      body: JSON.stringify({ question }),
    }),

  evaluation: () => request<EvaluationReport>("/api/evaluation"),

  observability: (params?: { limit?: number; patrolId?: string; operation?: string }) => {
    const qs = new URLSearchParams();
    if (params?.limit) qs.set("limit", String(params.limit));
    if (params?.patrolId) qs.set("patrol_id", params.patrolId);
    if (params?.operation) qs.set("operation", params.operation);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";
    return request<ObservabilitySummaryOut>(`/api/observability${suffix}`);
  },
};
