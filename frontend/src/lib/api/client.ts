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
  diseaseCandidates: (diseaseId: string, params: { limit?: number; offset?: number } = {}) =>
    request<DiseaseCandidateList>(
      "/api/diseases/" + encodeURIComponent(diseaseId) + "/candidates" + queryString(params),
    ),

  scoreDiseaseCandidate: (diseaseId: string, candidateId: string) =>
    request<FusionScoreData>(
      "/api/diseases/" + encodeURIComponent(diseaseId) + "/candidates/" + encodeURIComponent(candidateId) + "/score",
      { method: "POST" },
    ),

  retrieveDiseaseEvidence: (diseaseId: string, candidateId: string, budget = 5, overrideStop = false) =>
    request<DiseaseEvidenceRun>(
      "/api/diseases/" + encodeURIComponent(diseaseId) + "/candidates/" + encodeURIComponent(candidateId) + "/evidence" + queryString({ budget, override_stop: overrideStop }),
      { method: "POST" },
    ),

  evidenceRun: (runId: string) =>
    request<DiseaseEvidenceRun>("/api/evidence-runs/" + encodeURIComponent(runId)),

  annotateEvidence: (
    runId: string,
    body: {
      record_id: string;
      direction_label: "SUPPORT" | "CONTRADICT" | "UNKNOWN";
      reviewer_note: string;
    },
  ) =>
    request<EvidenceArticle>(
      "/api/evidence-runs/" + encodeURIComponent(runId) + "/annotations",
      { method: "POST", body: JSON.stringify(body) },
    ),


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


export type DiseaseCandidate = {
  candidate_id: string;
  disease_id: string;
  disease_name: string;
  pik: string;
  drug_name: string;
  search_terms: string[];
  chembl_id: string;
  uniprot_accession: string;
  gene_symbol: string;
  target_id: string;
  target_biotype: string;
  anchor_score: number | null;
  evidence_count: number;
  current_novelty: number | null;
  anchor_tier: string;
  source_split: string;
};

export type DiseaseCandidateList = {
  disease: { disease_id: string; name: string; code: string };
  total_pairs: number;
  total_proteins: number;
  returned: number;
  limit: number;
  offset: number;
  source_partition: string;
  items: DiseaseCandidate[];
  notes: string[];
};

export type EvidenceArticle = {
  record_id: string;
  title?: string | null;
  author_string?: string | null;
  journal?: string | null;
  publication_year?: string | null;
  abstract?: string | null;
  source_url: string;
  retrieval_intents: string[];
  annotation_status: string;
  direction_label?: "SUPPORT" | "CONTRADICT" | "UNKNOWN" | null;
  reviewer_note?: string | null;
};

export type DiseaseEvidenceRun = {
  run_id: string;
  created_at_utc: string;
  candidate: {
    candidate_id: string;
    disease_id: string;
    disease_name: string;
    drug_name: string;
    pik: string;
    gene_symbol: string;
    uniprot_accession: string;
    anchor_score: number | null;
    anchor_tier: string;
  };
  model_prediction: FusionScoreData;
  routing: {
    conformal_set: string;
    state: string;
    anchor_tier: string;
    policy: string;
    rationale: string;
    summary: string;
    tone: string;
    manual_override?: boolean;
    override_note?: string | null;
  };
  budget: {
    requested_cap: number;
    strategy: string;
    intent_allocations: Record<string, number>;
    queries_run: number;
    documents_returned: number;
  };
  records: EvidenceArticle[];
  failures: { intent: string; query?: string | null; error_type: string; error: string }[];
  notes: string[];
};
