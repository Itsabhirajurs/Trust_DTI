"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { useCandidates } from "@/lib/api/queries";

import { CandidatesHeader, CandidatesView } from "./candidates-view";
import { DiseaseCandidatesContent } from "./disease-candidates-content";

export function CandidatesContent() {
  const [diseaseContext, setDiseaseContext] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [pilotMode, setPilotMode] = useState(false);
  const [contextResolved, setContextResolved] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("disease_id")?.trim() ?? "";
    const name = params.get("disease_name")?.trim() ?? id;
    setDiseaseContext(id ? { id, name } : null);
    setPilotMode(params.get("pilot") === "week10");
    setContextResolved(true);
  }, []);

  const candidatesQuery = useCandidates({}, contextResolved && pilotMode);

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
        key={diseaseContext.id}
        diseaseId={diseaseContext.id}
        diseaseName={diseaseContext.name}
      />
    );
  }

  if (!pilotMode) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Candidate triage"
          description="Review compound–protein pairs for the disease selected in Disease Explorer, score them with Fusion V1 and send selected pairs to literature retrieval."
          chips={["Disease-specific review", "Live Fusion V1", "Europe PMC"]}
        />
        <Card className="space-y-3 p-5">
          <h2 className="text-base font-semibold text-ink">Start with a disease</h2>
          <p className="text-sm leading-6 text-muted">
            Candidate Triage is disease-aware. Select a disease first, then use its “Review candidates for this disease” action to load eligible compound–protein pairs. The historical nine-pair Week 10 pilot is kept separately so it does not get mistaken for the selected disease&apos;s candidate list.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/disease">Open Disease Explorer</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/candidates?pilot=week10">Open historical Week 10 pilot</Link>
            </Button>
          </div>
        </Card>
      </div>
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
        Historical Week 10 nine-pair label-blind retrieval pilot. This is not a disease-specific candidate pool and its stored probabilities are from the classical baseline, not Fusion V1.
        <p className="mt-2"><Link href="/disease" className="font-semibold text-blue underline">Choose a disease to start the live workflow.</Link></p>
      </div>
      <CandidatesView
        data={candidatesQuery.data.data}
        meta={candidatesQuery.data.meta}
        isFetching={candidatesQuery.isFetching}
      />
    </div>
  );
}
