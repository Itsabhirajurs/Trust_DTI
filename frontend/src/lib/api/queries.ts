"use client";

import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";

import {
  api,
  type FusionScoreCandidateRequest,
  type FusionScoreRequest,
  type FusionVariant,
  type DiseaseEvidenceRun,
  type DiseaseCandidateList,
} from "./client";

export const queryKeys = {
  health: ["health"] as const,
  overview: ["overview"] as const,
  diseases: (params: { q?: string; limit?: number }) =>
    ["diseases", params] as const,
  disease: (
    diseaseId: string,
    params: { proteins?: number; compounds?: number; association_limit?: number },
  ) => ["disease", diseaseId, params] as const,
  candidates: (params: { state?: string[]; tier?: string[] }) =>
    ["candidates", params] as const,
  diseaseCandidates: (diseaseId: string, params: { limit?: number; offset?: number }) =>
    ["disease-candidates", diseaseId, params] as const,
  evidenceRun: (runId: string) => ["evidence-run", runId] as const,
  routerPolicy: ["router", "policy"] as const,
  routerSimulation: (params: {
    conformal_set?: string;
    anchor_tier?: string;
    budget?: number;
  }) => ["router", "simulate", params] as const,
  modelEvidence: ["models", "evidence"] as const,
  baselineMetrics: (split: string) => ["models", "baseline", split] as const,
  fusionStatus: (variant: FusionVariant = "reproduction") =>
    ["fusion", "status", variant] as const,
  fusionMetrics: (split: string, variant: FusionVariant = "reproduction") =>
    ["fusion", "metrics", split, variant] as const,
};

export function useHealth() {
  return useQuery({ queryKey: queryKeys.health, queryFn: api.health });
}

export function useOverview() {
  return useQuery({ queryKey: queryKeys.overview, queryFn: api.overview });
}

export function useDiseases(params: { q?: string; limit?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.diseases(params),
    queryFn: () => api.diseases(params),
  });
}

export function useDisease(
  diseaseId: string,
  params: { proteins?: number; compounds?: number; association_limit?: number } = {},
) {
  return useQuery({
    queryKey: queryKeys.disease(diseaseId, params),
    queryFn: () => api.disease(diseaseId, params),
    enabled: Boolean(diseaseId),
  });
}

export function useCandidates(params: { state?: string[]; tier?: string[] } = {}, enabled = true) {
  return useQuery({
    queryKey: queryKeys.candidates(params),
    queryFn: () => api.candidates(params),
    enabled,
  });
}

export function useRouterPolicy() {
  return useQuery({
    queryKey: queryKeys.routerPolicy,
    queryFn: api.routerPolicy,
  });
}

export function useRouterSimulation(
  params: { conformal_set?: string; anchor_tier?: string; budget?: number } = {},
) {
  return useQuery({
    queryKey: queryKeys.routerSimulation(params),
    queryFn: () => api.routerSimulate(params),
    placeholderData: keepPreviousData,
  });
}

export function useModelEvidence() {
  return useQuery({
    queryKey: queryKeys.modelEvidence,
    queryFn: api.modelEvidence,
  });
}

export function useBaselineMetrics(split: string) {
  return useQuery({
    queryKey: queryKeys.baselineMetrics(split),
    queryFn: () => api.baselineMetrics(split),
    enabled: Boolean(split),
  });
}

export function useFusionStatus(variant: FusionVariant = "reproduction") {
  return useQuery({
    queryKey: queryKeys.fusionStatus(variant),
    queryFn: () => api.fusionStatus(variant === "reproduction" ? undefined : variant),
  });
}

export function useFusionMetrics(
  split: string,
  variant: FusionVariant = "reproduction",
) {
  return useQuery({
    queryKey: queryKeys.fusionMetrics(split, variant),
    queryFn: () =>
      api.fusionMetrics(split, variant === "reproduction" ? undefined : variant),
    enabled: Boolean(split),
  });
}

export function useFusionScore() {
  return useMutation({
    mutationFn: (body: FusionScoreRequest) => api.fusionScore(body),
  });
}

export function useFusionScoreCandidate() {
  return useMutation({
    mutationFn: (body: FusionScoreCandidateRequest) =>
      api.fusionScoreCandidate(body),
  });
}

export function useDiseaseCandidates(diseaseId: string, params: { limit?: number; offset?: number } = {}) {
  return useQuery({
    queryKey: queryKeys.diseaseCandidates(diseaseId, params),
    queryFn: () => api.diseaseCandidates(diseaseId, params),
    enabled: Boolean(diseaseId),
  });
}

export function useDiseaseCandidateScore() {
  return useMutation({
    mutationFn: ({ diseaseId, candidateId }: { diseaseId: string; candidateId: string }) =>
      api.scoreDiseaseCandidate(diseaseId, candidateId),
  });
}

export function useRetrieveDiseaseEvidence() {
  return useMutation({
    mutationFn: ({ diseaseId, candidateId, budget }: { diseaseId: string; candidateId: string; budget?: number }) =>
      api.retrieveDiseaseEvidence(diseaseId, candidateId, budget),
  });
}

export function useEvidenceRun(runId: string) {
  return useQuery({
    queryKey: queryKeys.evidenceRun(runId),
    queryFn: () => api.evidenceRun(runId),
    enabled: Boolean(runId),
    refetchOnWindowFocus: false,
  });
}

export function useAnnotateEvidence() {
  return useMutation({
    mutationFn: ({ runId, recordId, directionLabel, reviewerNote }: {
      runId: string;
      recordId: string;
      directionLabel: 'SUPPORT' | 'CONTRADICT' | 'UNKNOWN';
      reviewerNote: string;
    }) => api.annotateEvidence(runId, {
      record_id: recordId,
      direction_label: directionLabel,
      reviewer_note: reviewerNote,
    }),
  });
}
