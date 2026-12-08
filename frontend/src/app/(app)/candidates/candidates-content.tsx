"use client";

import { useEffect, useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { useCandidates } from "@/lib/api/queries";

import { CandidatesHeader, CandidatesView } from "./candidates-view";
import { DiseaseCandidatesContent } from "./disease-candidates-content";

export function CandidatesContent() {
  const [diseaseContext, setDiseaseContext] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [contextResolved, setContextResolved] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("disease_id")?.trim() ?? "";
    const name = params.get("disease_name")?.trim() ?? id;
    setDiseaseContext(id ? { id, name } : null);
    setContextResolved(true);
  }, []);

  const candidatesQuery = useCandidates({}, contextResolved && !diseaseContext);

  if (!contextResolved) {
    return (
      <div className="space-y-8">
        <CandidatesHeader />
        <ApiLoadingState label="Opening candidate review" rows={4} />
      </div>
    );
  }

  if (diseaseContext) {
    return (
      <DiseaseCandidatesContent
        diseaseId={diseaseContext.id}
        diseaseName={diseaseContext.name}
      />
    );
  }

  if (candidatesQuery.isPending) {
    return (
      <div className="space-y-8">
        <CandidatesHeader />
        <ApiLoadingState label="Loading the historical Week 10 pilot candidate set" rows={6} />
      </div>
    );
  }

  if (candidatesQuery.isError) {
    return (
      <div className="space-y-8">
        <CandidatesHeader />
        <ApiErrorState
          error={candidatesQuery.error}
          onRetry={() => candidatesQuery.refetch()}
        />
      </div>
    );
  }

  if (!candidatesQuery.data) return null;

  return (
    <div className="space-y-6">
      <div className="rounded-md border border-amber/40 bg-amber-soft/40 p-3 text-sm leading-6 text-muted">
        This is the historical nine-pair Week 10 label-blind literature pilot, not a disease-specific candidate pool. To review candidates for a disease, open Disease Explorer and choose “Review candidates for this disease”.
      </div>
      <CandidatesView
        data={candidatesQuery.data.data}
        meta={candidatesQuery.data.meta}
        isFetching={candidatesQuery.isFetching}
      />
    </div>
  );
}
