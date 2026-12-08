"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, BookOpen, BrainCircuit, FlaskConical, Search } from "lucide-react";

import { ApiErrorState, ApiLoadingState } from "@/components/api-states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  useDiseaseCandidates,
  useDiseaseCandidateScore,
  useRetrieveDiseaseEvidence,
} from "@/lib/api/queries";

type Props = {
  diseaseId: string;
  diseaseName: string;
};

export function DiseaseCandidatesContent({ diseaseId, diseaseName }: Props) {
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const [allItems, setAllItems] = useState<import("@/lib/api/client").DiseaseCandidate[]>([]);
  const candidatesQuery = useDiseaseCandidates(diseaseId, { limit: 100, offset });
  const scoreMutation = useDiseaseCandidateScore();
  const evidenceMutation = useRetrieveDiseaseEvidence();
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setOffset(0);
    setAllItems([]);
    setSelectedId("");
    setSearch("");
  }, [diseaseId]);

  useEffect(() => {
    const page = candidatesQuery.data?.data.items;
    if (!page) return;
    setAllItems((current) => {
      if (offset === 0) return page;
      const seen = new Set(current.map((item) => item.candidate_id));
      return [...current, ...page.filter((item) => !seen.has(item.candidate_id))];
    });
  }, [candidatesQuery.data, offset]);

  const items = allItems;
  useEffect(() => {
    if (!selectedId && items.length) setSelectedId(items[0].candidate_id);
  }, [items, selectedId]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) =>
      [item.drug_name, item.chembl_id, item.gene_symbol, item.uniprot_accession]
        .some((value) => value.toLowerCase().includes(q)),
    );
  }, [items, search]);

  const selected = items.find((item) => item.candidate_id === selectedId);
  const scored = scoreMutation.data?.data;
  const evidenceRun = evidenceMutation.data?.data;

  function selectCandidate(candidateId: string) {
    setSelectedId(candidateId);
    scoreMutation.reset();
    evidenceMutation.reset();
  }

  async function scoreSelected() {
    if (!selected) return;
    try {
      await scoreMutation.mutateAsync({ diseaseId, candidateId: selected.candidate_id });
    } catch {
      // Mutation error is displayed beside the scoring action.
    }
  }

  async function retrieveEvidence(overrideStop = false) {
    if (!selected) return;
    try {
      const result = await evidenceMutation.mutateAsync({
        diseaseId,
        candidateId: selected.candidate_id,
        budget: 5,
        overrideStop,
      });
      router.push(`/router?run_id=${encodeURIComponent(result.data.run_id)}`);
    } catch {
      // Mutation error is displayed beside the retrieval action.
    }
  }

  if (candidatesQuery.isPending) {
    return (
      <div className="space-y-6">
        <PageHeader title="Disease-specific candidate triage" description={diseaseName} />
        <ApiLoadingState label="Finding eligible compound–protein pairs for this disease" rows={6} />
      </div>
    );
  }

  if (candidatesQuery.isError) {
    return (
      <div className="space-y-6">
        <PageHeader title="Disease-specific candidate triage" description={diseaseName} />
        <ApiErrorState error={candidatesQuery.error} onRetry={() => candidatesQuery.refetch()} />
      </div>
    );
  }

  const data = candidatesQuery.data?.data;
  if (!data) return null;

  return (
    <div className="space-y-7">
      <PageHeader
        title="Candidate triage"
        description={`Disease-specific candidate pairs for ${data.disease.name} (${data.disease.disease_id}). Select a pair, run the preserved Fusion V1 model, then retrieve supporting or contradictory literature.`}
        chips={["Disease-linked workflow", "Human targets", "Live Fusion V1"]}
      />

      <Card className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="blue">Selected disease</Badge>
          <span className="font-mono text-xs text-muted">{data.disease.disease_id}</span>
        </div>
        <h2 className="text-lg font-semibold text-ink">{data.disease.name}</h2>
        <p className="text-xs leading-5 text-muted">
          Candidate pool source: {data.source_partition}. The old nine-pair Week 10 literature pilot is separate and is not used here.
        </p>
      </Card>

      <section className="grid gap-3 sm:grid-cols-3">
        <MetricCard label="Eligible pairs" value={data.total_pairs.toLocaleString()} note="Available in this disease pool" icon={FlaskConical} tone="blue" />
        <MetricCard label="Associated proteins" value={data.total_proteins.toLocaleString()} note="Open Targets direct associations" icon={BrainCircuit} tone="teal" />
        <MetricCard label="Loaded for review" value={items.length.toLocaleString()} note="First page · maximum 100" icon={Search} tone="purple" />
      </section>

      {data.total_pairs === 0 ? (
        <EmptyState
          title="No scoreable candidate pairs found"
          body="No pair for this disease was found in the current random-split baseline prediction artifact with both a local standardised compound SMILES and a mapped human protein sequence. This does not mean the disease has no known interactions."
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-12">
          <section className="min-w-0 space-y-3 xl:col-span-7">
            <SectionHeader
              title="Disease-specific candidate pairs"
              description="Choose a pair to inspect its curated disease anchor and run Fusion V1. Observed assay labels are hidden during review."
            />
            <Card className="space-y-3 p-4">
              <Label htmlFor="candidate-search">Search the loaded pairs</Label>
              <Input
                id="candidate-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search compound, ChEMBL ID, gene or UniProt accession"
              />
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Compound</TableHead>
                      <TableHead>Target</TableHead>
                      <TableHead className="text-right">Anchor</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.map((item) => (
                      <TableRow
                        key={item.candidate_id}
                        data-state={item.candidate_id === selectedId ? "selected" : undefined}
                        className="cursor-pointer"
                        onClick={() => selectCandidate(item.candidate_id)}
                      >
                        <TableCell>
                          <p className="max-w-64 truncate font-medium text-ink">{item.drug_name || item.chembl_id || "Compound " + item.pik.slice(0, 14)}</p>
                          <p className="font-mono text-[11px] text-muted">{item.chembl_id || item.pik.slice(0, 18)}</p>
                        </TableCell>
                        <TableCell>
                          <p className="font-semibold text-ink">{item.gene_symbol || "—"}</p>
                          <p className="font-mono text-[11px] text-muted">{item.uniprot_accession}</p>
                        </TableCell>
                        <TableCell className="text-right">
                          <p className="font-semibold tabular-nums text-ink">{item.anchor_score?.toFixed(3) ?? "—"}</p>
                          <Badge tone={item.anchor_tier === "STRONG" ? "teal" : item.anchor_tier === "MODERATE" ? "blue" : "neutral"}>{item.anchor_tier}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted">
                Showing {visible.length} of {items.length.toLocaleString()} loaded pairs ({data.total_pairs.toLocaleString()} total eligible pairs).
              </p>
              {items.length < data.total_pairs ? (
                <Button
                  className="w-full"
                  variant="outline"
                  onClick={() => setOffset(items.length)}
                  loading={candidatesQuery.isFetching}
                  disabled={candidatesQuery.isFetching}
                >
                  Load next 100 candidates
                </Button>
              ) : null}
            </Card>
          </section>

          <section className="min-w-0 space-y-3 xl:col-span-5">
            <SectionHeader title="Selected pair" description="Curated anchor context plus an on-demand prediction from the full-scale Fusion V1.1 checkpoint." />
            {selected ? (
              <Card className="space-y-4 p-5">
                <div>
                  <Badge tone="blue">Disease association</Badge>
                  <h3 className="mt-2 text-base font-semibold text-ink">{selected.drug_name || selected.chembl_id || "Compound " + selected.pik.slice(0, 14)}</h3>
                  <p className="text-sm text-muted">{selected.gene_symbol} · UniProt {selected.uniprot_accession}</p>
                  <p className="mt-1 text-xs text-muted">{selected.chembl_id || selected.pik}</p>
                  {selected.search_terms?.length ? (
                    <p className="mt-1 text-xs text-muted">
                      Literature search names: {selected.search_terms.join(" · ")}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-amber-700">
                      No ChEMBL search synonym was found; Europe PMC will use the available ChEMBL identifier if present.
                    </p>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-md border border-border p-3">
                    <p className="text-xs text-muted">Association score</p>
                    <p className="mt-1 text-xl font-semibold tabular-nums">{selected.anchor_score?.toFixed(3) ?? "—"}</p>
                  </div>
                  <div className="rounded-md border border-border p-3">
                    <p className="text-xs text-muted">Anchor tier</p>
                    <p className="mt-1 text-xl font-semibold">{selected.anchor_tier}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Button className="w-full" onClick={scoreSelected} loading={scoreMutation.isPending} disabled={scoreMutation.isPending}>
                    <BrainCircuit className="size-4" /> Score with full-scale Fusion V1.1
                  </Button>
                  {scoreMutation.error ? <p role="alert" className="text-xs text-red-700">{scoreMutation.error instanceof Error ? scoreMutation.error.message : "Fusion V1 scoring failed."}</p> : null}
                </div>

                {scored ? (
                  <div className="space-y-3 rounded-md border border-border bg-surface-subtle p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-semibold text-ink">Live Fusion V1 result</h4>
                      <Badge tone="purple">{scored.split} checkpoint</Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs text-muted">P(ACTIVE), calibrated</p>
                        <p className="text-2xl font-semibold tabular-nums">{(scored.p_active * 100).toFixed(2)}%</p>
                      </div>
                      <div>
                        <p className="text-xs text-muted">Predicted label</p>
                        <p className="text-2xl font-semibold">{scored.predicted_label}</p>
                      </div>
                    </div>
                    <p className="text-sm text-muted">Conformal prediction set: <strong>{scored.conformal_set_text}</strong></p>
                    <p className="text-xs leading-5 text-muted">Model: {scored.model_id}. This is a research prediction, not measured binding or therapeutic efficacy. The saved checkpoint is a row-capped Week 12 pilot.</p>
                    <Button className="w-full" variant="secondary" onClick={() => retrieveEvidence(false)} loading={evidenceMutation.isPending} disabled={evidenceMutation.isPending}>
                      <BookOpen className="size-4" /> Apply router policy and search Europe PMC
                    </Button>
                    {scored.conformal_set_text?.toUpperCase() === "INACTIVE" ? (
                      <div className="space-y-2 rounded-md border border-amber/40 bg-amber-soft/30 p-3">
                        <p className="text-xs leading-5 text-muted">
                          The automatic policy is STOP for a confidently INACTIVE prediction, so the normal action above will save the decision without querying Europe PMC. For research review, you may explicitly override STOP to search counter-evidence and general context.
                        </p>
                        <Button className="w-full" variant="outline" onClick={() => retrieveEvidence(true)} loading={evidenceMutation.isPending} disabled={evidenceMutation.isPending}>
                          <BookOpen className="size-4" /> Search counter-evidence anyway (override STOP)
                        </Button>
                      </div>
                    ) : null}
                    {evidenceMutation.error ? <p role="alert" className="text-xs text-red-700">{evidenceMutation.error instanceof Error ? evidenceMutation.error.message : "Europe PMC retrieval failed."}</p> : null}
                    {evidenceRun ? (
                      <Button className="w-full" variant="outline" onClick={() => router.push(`/router?run_id=${encodeURIComponent(evidenceRun.run_id)}`)}>
                        Open retrieved evidence <ArrowRight className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-xs leading-5 text-muted">
                    No Fusion V1 result yet. Select “Score with full-scale Fusion V1.1” to run ChemBERTa + ESM-2 encoders and the saved random-split Fusion checkpoint.
                  </p>
                )}
              </Card>
            ) : (
              <EmptyState title="Select a candidate pair" body="Choose a row from the table to inspect and score it." />
            )}
          </section>
        </div>
      )}

      <Card className="p-4">
        <h3 className="font-semibold text-ink">How this workflow is built</h3>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-xs leading-5 text-muted">
          <li>The selected disease provides its complete direct Open Targets protein associations.</li>
          <li>Those UniProt accessions are joined to compound–protein pairs in the random-split baseline prediction artifact.</li>
          <li>Pairs without a local standardised SMILES or human sequence are excluded, so every displayed pair is scoreable.</li>
          <li>The baseline model is only the candidate-pool source. The displayed live probability is produced by the saved full-scale Fusion V1.1 checkpoint.</li>
          <li>Evidence retrieval runs the Fusion scorer again, applies the deterministic policy, searches Europe PMC, and saves papers as UNANNOTATED for human review.</li>
        </ol>
        {data.notes.map((note) => <p key={note} className="mt-2 text-xs text-muted">{note}</p>)}
      </Card>
    </div>
  );
}
