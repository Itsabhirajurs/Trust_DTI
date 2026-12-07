// Provenance: D-031. AI-assisted dashboard implementation.
import type { components } from "./schema";

type Schemas = components["schemas"];

export type ApiMeta = Schemas["ApiMeta"];
export type HealthData = Schemas["HealthData"];
export type OverviewData = Schemas["OverviewData"];
export type DiseaseSearchData = Schemas["DiseaseSearchData"];
export type DiseaseDetailData = Schemas["DiseaseDetailData"];
export type Network2Coverage = Schemas["Network2Coverage"];
export type CandidateListData = Schemas["CandidateListData"];
export type RouterPolicyData = Schemas["RouterPolicyData"];
export type RouterSimulationData = Schemas["RouterSimulationData"];
export type ModelEvidenceData = Schemas["ModelEvidenceData"];
export type BaselineMetricsData = Schemas["BaselineMetricsData"];
export type FusionStatusData = Schemas["FusionStatusData"];
export type FusionMetricsData = Schemas["FusionMetricsData"];
export type FusionScoreData = Schemas["FusionScoreData"];
export type FusionScoreRequest = Schemas["FusionScoreRequest"];
export type FusionScoreCandidateRequest =
  Schemas["FusionScoreCandidateRequest"];

export type ApiEnvelope<T> = {
  data: T;
  meta: ApiMeta;
  warnings?: string[];
};

type ErrorPayload = {
  error?: {
    code?: string;
    message?: string;
    details?: unknown;
  };
  meta?: ApiMeta;
};

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000"
).replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(
    message: string,
    options: {
      status: number;
      code: string;
      details?: unknown;
      requestId?: string;
    },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = options.status;
    this.code = options.code;
    this.details = options.details;
    this.requestId = options.requestId;
  }
}

function queryString(
  params: Record<string, string | number | boolean | string[] | undefined>,
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
      continue;
    }
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

function isErrorPayload(value: unknown): value is ErrorPayload {
  return typeof value === "object" && value !== null && "error" in value;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiEnvelope<T>> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorPayload = isErrorPayload(payload) ? payload : null;
    const body = errorPayload?.error;
    throw new ApiError(body?.message ?? "The local API could not complete this request.", {
      status: response.status,
      code: body?.code ?? "request_failed",
      details: body?.details,
      requestId: response.headers.get("X-Request-ID") ?? errorPayload?.meta?.request_id ?? undefined,
    });
  }

  return payload as ApiEnvelope<T>;
}

export type FusionVariant = "reproduction" | "full";

export const api = {
  health: () => request<HealthData>("/api/health"),

  overview: () => request<OverviewData>("/api/overview"),

  diseases: (params: { q?: string; limit?: number } = {}) =>
    request<DiseaseSearchData>(`/api/diseases${queryString(params)}`),

  disease: (
    diseaseId: string,
    params: { proteins?: number; compounds?: number; association_limit?: number } = {},
  ) =>
    request<DiseaseDetailData>(
      `/api/diseases/${encodeURIComponent(diseaseId)}${queryString(params)}`,
    ),

  candidates: (params: { state?: string[]; tier?: string[] } = {}) =>
    request<CandidateListData>(`/api/candidates${queryString(params)}`),

  routerPolicy: () => request<RouterPolicyData>("/api/router/policy"),

  routerSimulate: (params: {
    conformal_set?: string;
    anchor_tier?: string;
    budget?: number;
  } = {}) =>
    request<RouterSimulationData>(
      `/api/router/simulate${queryString(params)}`,
    ),

  modelEvidence: () => request<ModelEvidenceData>("/api/models/evidence"),

  baselineMetrics: (split: string) =>
    request<BaselineMetricsData>(
      `/api/models/baseline/${encodeURIComponent(split)}`,
    ),

  fusionStatus: (variant?: FusionVariant) =>
    request<FusionStatusData>(
      `/api/fusion/status${queryString(variant ? { variant } : {})}`,
    ),

  fusionMetrics: (split: string, variant?: FusionVariant) =>
    request<FusionMetricsData>(
      `/api/fusion/metrics/${encodeURIComponent(split)}${queryString(variant ? { variant } : {})}`,
    ),

  fusionScore: (body: FusionScoreRequest) =>
    request<FusionScoreData>("/api/fusion/score", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  fusionScoreCandidate: (body: FusionScoreCandidateRequest) =>
    request<FusionScoreData>("/api/fusion/score-candidate", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
