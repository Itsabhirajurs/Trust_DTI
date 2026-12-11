"use client";

import { useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import {
  useBaselineMetrics,
  useFusionStatus,
  useModelEvidence,
} from "@/lib/api/queries";

import { ModelsHeader, ModelsView } from "./models-view";

const DEFAULT_SPLIT = "random";

export function ModelsContent() {
  const [selectedSplit, setSelectedSplit] = useState(DEFAULT_SPLIT);

  const evidenceQuery = useModelEvidence();
  const baselineQuery = useBaselineMetrics(selectedSplit);
  const statusQuery = useFusionStatus();
  const fullStatusQuery = useFusionStatus("full");

  if (evidenceQuery.isPending) {
    return (
      <div className="space-y-8">
        <ModelsHeader />
        <ApiLoadingState label="Loading model evidence" rows={6} />
      </div>
    );
  }

  if (evidenceQuery.isError) {
    return (
      <div className="space-y-8">
        <ModelsHeader />
        <ApiErrorState
          error={evidenceQuery.error}
          onRetry={() => evidenceQuery.refetch()}
        />
      </div>
    );
  }

  const envelope = evidenceQuery.data;
  if (!envelope) {
    return (
      <div className="space-y-8">
        <ModelsHeader />
        <ApiLoadingState label="Waiting for the local API" rows={5} />
      </div>
    );
  }

  return (
    <ModelsView
      evidence={envelope.data}
      meta={envelope.meta}
      fusionStatus={statusQuery.data?.data}
      fullFusionStatus={fullStatusQuery.data?.data}
      fusionStatusPending={statusQuery.isPending}
      fusionStatusError={statusQuery.error}
      onRetryFusionStatus={() => statusQuery.refetch()}
      fullFusionStatusPending={fullStatusQuery.isPending}
      fullFusionStatusError={fullStatusQuery.error}
      onRetryFullFusionStatus={() => fullStatusQuery.refetch()}
      selectedSplit={selectedSplit}
      onSelectedSplitChange={setSelectedSplit}
      baseline={baselineQuery.data?.data}
      baselinePending={baselineQuery.isPending}
      baselineFetching={baselineQuery.isFetching}
      baselineError={baselineQuery.error}
      onRetryBaseline={() => baselineQuery.refetch()}
      isFetching={evidenceQuery.isFetching}
    />
  );
}
