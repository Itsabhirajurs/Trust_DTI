"use client";

import { useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import {
  useCandidates,
  useFusionMetrics,
  useFusionScore,
  useFusionScoreCandidate,
  useFusionStatus,
} from "@/lib/api/queries";
import type {
  ApiEnvelope,
  FusionScoreData,
  FusionVariant,
} from "@/lib/api/client";

import {
  DEFAULT_SCORING_VARIANT,
  isFusionSplit,
  isFusionVariant,
  scoringKey,
  scoringInputReady,
  scoreResultLabel,
  type FusionSplit,
  type ScoringMode,
} from "./scoring-format";
import { ScoringHeader, ScoringView } from "./scoring-view";

const DEFAULT_SPLIT: FusionSplit = "targetcold";
const LIVE_SCORING_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_LIVE_SCORING !== "false";

type ResultRecord = {
  key: string;
  envelope: ApiEnvelope<FusionScoreData>;
};

export function ScoringContent() {
  const [variant, setVariant] =
    useState<FusionVariant>(DEFAULT_SCORING_VARIANT);
  const [selectedSplit, setSelectedSplit] = useState<FusionSplit>(DEFAULT_SPLIT);
  const [mode, setMode] = useState<ScoringMode>("candidate");
  const [candidateId, setCandidateId] = useState<string | undefined>();
  const [smiles, setSmiles] = useState("");
  const [sequence, setSequence] = useState("");
  const [resultRecord, setResultRecord] = useState<ResultRecord | null>(null);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const statusQuery = useFusionStatus(variant);
  const metricsQuery = useFusionMetrics(selectedSplit, variant);
  const candidatesQuery = useCandidates();
  const candidateScore = useFusionScoreCandidate();
  const customScore = useFusionScore();

  const candidates = candidatesQuery.data?.data;
  const selectedCandidate =
    candidates?.items.find((candidate) => candidate.candidate_id === candidateId) ??
    candidates?.items[0];

  const currentKey = scoringKey({
    mode,
    split: selectedSplit,
    variant,
    candidateId: selectedCandidate?.candidate_id,
    smiles,
    sequence,
  });
  const ready = Boolean(statusQuery.data?.data.available) && scoringInputReady({
    mode,
    split: selectedSplit,
    candidateId: selectedCandidate?.candidate_id,
    smiles,
    sequence,
  });
  const isScoring =
    mode === "candidate" ? candidateScore.isPending : customScore.isPending;
  const matchingResult =
    resultRecord?.key === currentKey ? resultRecord : undefined;

  function resetResult() {
    setResultRecord(null);
    setSubmitError(null);
  }

  function handleSplitChange(value: string) {
    if (!isFusionSplit(value)) {
      return;
    }
    setSelectedSplit(value);
    resetResult();
  }

  function handleVariantChange(value: string) {
    if (!isFusionVariant(value)) {
      return;
    }
    setVariant(value);
    resetResult();
  }

  function handleModeChange(value: ScoringMode) {
    setMode(value);
    resetResult();
  }

  function handleCandidateChange(value: string) {
    setCandidateId(value);
    resetResult();
  }

  function handleSmilesChange(value: string) {
    setSmiles(value);
    resetResult();
  }

  function handleSequenceChange(value: string) {
    setSequence(value);
    resetResult();
  }

  async function handleScore() {
    if (!ready || isScoring) {
      return;
    }

    setSubmitError(null);

    try {
      let envelope: ApiEnvelope<FusionScoreData>;

      if (mode === "candidate") {
        if (!selectedCandidate) {
          return;
        }
        envelope = await candidateScore.mutateAsync({
          split: selectedSplit,
          variant,
          candidate_id: selectedCandidate.candidate_id,
        });
      } else {
        envelope = await customScore.mutateAsync({
          split: selectedSplit,
          variant,
          smiles: smiles.trim(),
          sequence: sequence.trim(),
        });
      }

      setResultRecord({ key: currentKey, envelope });
    } catch (error) {
      setResultRecord(null);
      setSubmitError(error);
    }
  }

  if (statusQuery.isPending) {
    return (
      <div className="space-y-8">
        <ScoringHeader liveEnabled={LIVE_SCORING_ENABLED} />
        <ApiLoadingState label="Loading the local Fusion V1 scorer" rows={6} />
      </div>
    );
  }

  if (statusQuery.isError) {
    return (
      <div className="space-y-8">
        <ScoringHeader liveEnabled={LIVE_SCORING_ENABLED} />
        <ApiErrorState
          error={statusQuery.error}
          onRetry={() => statusQuery.refetch()}
        />
      </div>
    );
  }

  if (!statusQuery.data) {
    return (
      <div className="space-y-8">
        <ScoringHeader liveEnabled={LIVE_SCORING_ENABLED} />
        <ApiLoadingState label="Waiting for the local API" rows={5} />
      </div>
    );
  }

  return (
    <ScoringView
      status={statusQuery.data.data}
      metrics={metricsQuery.data?.data}
      metricsPending={metricsQuery.isPending}
      metricsError={metricsQuery.error}
      onRetryMetrics={() => metricsQuery.refetch()}
      split={selectedSplit}
      onSplitChange={handleSplitChange}
      variant={variant}
      onVariantChange={handleVariantChange}
      mode={mode}
      onModeChange={handleModeChange}
      candidateId={candidateId ?? selectedCandidate?.candidate_id}
      onCandidateChange={handleCandidateChange}
      candidates={candidates}
      candidatesPending={candidatesQuery.isPending}
      candidatesError={candidatesQuery.error}
      onRetryCandidates={() => candidatesQuery.refetch()}
      selectedCandidate={selectedCandidate}
      smiles={smiles}
      sequence={sequence}
      onSmilesChange={handleSmilesChange}
      onSequenceChange={handleSequenceChange}
      onScore={handleScore}
      isScoring={isScoring}
      scoreError={submitError}
      result={
        matchingResult
          ? {
              key: matchingResult.key,
              envelope: matchingResult.envelope,
            }
          : undefined
      }
      resultLabel={
        matchingResult
          ? scoreResultLabel(matchingResult.envelope.data)
          : undefined
      }
      liveEnabled={LIVE_SCORING_ENABLED}
    />
  );
}

