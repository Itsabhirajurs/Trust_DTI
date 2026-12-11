"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Download,
  FlaskConical,
  GitBranch,
  RotateCcw,
  Search,
  ShieldCheck,
  Target,
  X,
} from "lucide-react";


import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/help-tip";
import { EmptyState } from "@/components/ui/empty-state";
import { Input, Label } from "@/components/ui/input";
import { MetricCard } from "@/components/ui/metric-card";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { contextHelp, emptyStates, pageCopy } from "@/content/copy";
import { publicText } from "@/content/public-labels";
import type { ApiMeta, CandidateListData } from "@/lib/api/client";
import { setLabels } from "@/lib/router-policy";

import { CandidateMap } from "./candidate-map";
import {
  candidatePolicy,
  candidateStateLabel,
  candidateStateOrder,
  candidateStateSet,
  candidateStateTone,
  candidatesToCsv,
  filterCandidates,
  formatAnchorScore,
  formatNovelty,
  formatNumber,
  formatPhase,
  formatProbability,
  type Candidate,
} from "./candidates-format";

const stateBar: Record<string, string> = {
  ACTIVE_ONLY: "bg-teal",
  UNCERTAIN: "bg-amber",
  INACTIVE_ONLY: "bg-red",
};

export function CandidatesHeader() {
  const copy = pageCopy.candidates;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
    />
  );
}

export function CandidatesView({
  data,
}: {
  data: CandidateListData;
  meta: ApiMeta;
  isFetching?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [selectedTier, setSelectedTier] = useState("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const tierOptions = useMemo(
    () =>
      Array.from(
        new Set([
          ...Object.keys(data.tier_counts ?? {}),
          ...data.items.map((item) => item.anchor_tier),
        ]),
      ).sort(),
    [data.items, data.tier_counts],
  );

  const rows = useMemo(
    () =>
      filterCandidates(data.items, {
        query,
        states: selectedStates,
        tiers: selectedTier === "all" ? [] : [selectedTier],
      }),
    [data.items, query, selectedStates, selectedTier],
  );

  const selectedCandidate =
    rows.find((candidate) => candidate.candidate_id === selectedId) ?? rows[0];

  const hasFilters =
    query.trim().length > 0 ||
    selectedStates.length > 0 ||
    selectedTier !== "all";

  function toggleState(state: string) {
    setSelectedStates((current) =>
      current.includes(state)
        ? current.filter((value) => value !== state)
        : [...current, state],
    );
  }

  function resetFilters() {
    setQuery("");
    setSelectedStates([]);
    setSelectedTier("all");
    setSelectedId(null);
  }

  function exportCsv() {
    if (!rows.length) {
      return;
    }
    const blob = new Blob([candidatesToCsv(rows)], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "candidate_set_filtered.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const activeCount = data.state_counts?.ACTIVE_ONLY ?? 0;
  const uncertainCount = data.state_counts?.UNCERTAIN ?? 0;
  const inactiveCount = data.state_counts?.INACTIVE_ONLY ?? 0;

  return (
    <div className="space-y-8">
      <CandidatesHeader />

      <p className="rounded-md border border-border bg-surface px-4 py-3 text-sm leading-6 text-muted">
        Label-blind review set: observed DTI labels and retrieved text are
        hidden. Uncertainty and provenance remain visible for human triage.
      </p>

      <section aria-labelledby="candidate-metrics-title" className="space-y-3">
        <SectionHeader
          id="candidate-metrics-title"
          title="Candidate set at a glance"
          description="Counts come from the candidate artifact. The three conformal states are balanced by construction, not filtered from a truth ranking."
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Candidate pairs"
            value={formatNumber(data.total)}
            note="Label-blind review aids"
            icon={FlaskConical}
            tone="blue"
          />
          <MetricCard
            label="ACTIVE only"
            value={formatNumber(activeCount)}
            note="Confident active conformal set"
            icon={Target}
            tone="teal"
          />
          <MetricCard
            label="Uncertain"
            value={formatNumber(uncertainCount)}
            note="Both labels remain plausible"
            icon={ShieldCheck}
            tone="amber"
          />
          <MetricCard
            label="INACTIVE only"
            value={formatNumber(inactiveCount)}
            note="Confident inactive conformal set"
            icon={GitBranch}
            tone="red"
          />
        </div>
      </section>

      <Card className="overflow-hidden">
        <div className="border-b border-border/80 px-5 py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">
                Filter the review set
              </p>
              <p className="mt-0.5 text-xs leading-5 text-muted">
                Filters change the map, table, and selected detail together.
              </p>
            </div>
            <Badge tone={hasFilters ? "amber" : "neutral"} size="sm" dot>
              {hasFilters ? "Filtered" : "All candidates"}
            </Badge>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1 space-y-2">
              <Label htmlFor="candidate-search">Search candidates</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-soft"
                  aria-hidden
                />
                <Input
                  id="candidate-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Compound, gene, disease, ChEMBL, UniProt, or candidate ID"
                  className="pl-9 pr-9"
                  autoComplete="off"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    aria-label="Clear candidate search"
                    className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted transition-colors hover:bg-[#eaf1f8] hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue"
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                ) : null}
              </div>
            </div>

            <div className="w-full space-y-2 lg:w-56">
              <Label htmlFor="candidate-tier">Anchor tier</Label>
              <Select value={selectedTier} onValueChange={setSelectedTier}>
                <SelectTrigger
                  id="candidate-tier"
                  aria-label="Filter by anchor tier"
                >
                  <SelectValue placeholder="All anchor tiers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All anchor tiers</SelectItem>
                  {tierOptions.map((tier) => (
                    <SelectItem key={tier} value={tier}>
                      {tier} ({data.tier_counts?.[tier] ?? 0})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={exportCsv}
                disabled={rows.length === 0}
              >
                <Download aria-hidden />
                Export CSV
              </Button>
              <Button
                variant="ghost"
                onClick={resetFilters}
                disabled={!hasFilters}
              >
                <RotateCcw aria-hidden />
                Reset
              </Button>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border/70 pt-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">
              Conformal state
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant={selectedStates.length === 0 ? "primary" : "secondary"}
                aria-pressed={selectedStates.length === 0}
                onClick={() => setSelectedStates([])}
              >
                All states
              </Button>
              {candidateStateOrder.map((state) => (
                <Button
                  key={state}
                  size="sm"
                  variant={
                    selectedStates.includes(state) ? "primary" : "secondary"
                  }
                  aria-pressed={selectedStates.includes(state)}
                  onClick={() => toggleState(state)}
                >
                  <span
                    aria-hidden
                    className="size-1.5 rounded-full"
                    style={{
                      backgroundColor:
                        state === "ACTIVE_ONLY"
                          ? "#159b85"
                          : state === "UNCERTAIN"
                            ? "#d99235"
                            : "#b24a4a",
                    }}
                  />
                  {candidateStateLabel(state)}
                  <span className="text-[11px] opacity-75">
                    {data.state_counts?.[state] ?? 0}
                  </span>
                </Button>
              ))}
            </div>
            <p aria-live="polite" className="text-xs leading-5 text-muted">
              Showing {rows.length} of {data.items.length} candidate pairs.
              State counts describe the full set.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 space-y-4 xl:col-span-8">
          <CandidateMap items={rows} />
          <CandidateTable
            rows={rows}
            selectedId={selectedCandidate?.candidate_id}
            hasFilters={hasFilters}
            onSelect={setSelectedId}
            onReset={resetFilters}
          />
        </div>

        <div className="min-w-0 space-y-4 xl:col-span-4">
          <CandidateDetail candidate={selectedCandidate} />
          <CandidateDistribution data={data} />
        </div>
      </div>

      <CandidateNotes notes={data.notes ?? []} />
    </div>
  );
}

function CandidateTable({
  rows,
  selectedId,
  hasFilters,
  onSelect,
  onReset,
}: {
  rows: Candidate[];
  selectedId?: string;
  hasFilters: boolean;
  onSelect: (candidateId: string) => void;
  onReset: () => void;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Candidate table</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            The table is the accessible fallback for the map. Select a row to
            inspect its route policy and provenance.
          </p>
        </div>
        <Badge tone="neutral" size="sm">
          {rows.length} shown
        </Badge>
      </div>

      {rows.length ? (
        <Table>
          <TableCaption className="sr-only">
            Label-blind candidate pairs with conformal state, classical baseline
            probability, curated anchor score, and maximum phase.
          </TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Compound</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Disease</TableHead>
              <TableHead>
                <span className="inline-flex items-center gap-1">
                  State
                  <HelpTip
                    term={contextHelp.conformalSet.term}
                    definition={contextHelp.conformalSet.definition}
                  />
                </span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  p(ACTIVE)
                  <HelpTip
                    term={contextHelp.probability.term}
                    definition={contextHelp.probability.definition}
                  />
                </span>
              </TableHead>
              <TableHead className="text-right">
                <span className="inline-flex items-center justify-end gap-1">
                  Anchor
                  <HelpTip
                    term={contextHelp.anchorTier.term}
                    definition={contextHelp.anchorTier.definition}
                  />
                </span>
              </TableHead>
              <TableHead className="text-right">Phase</TableHead>
              <TableHead>
                <span className="sr-only">Inspect</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((candidate) => {
              const selected = candidate.candidate_id === selectedId;
              return (
                <TableRow
                  key={candidate.candidate_id}
                  data-state={selected ? "selected" : undefined}
                >
                  <TableCell>
                    <p className="font-semibold text-ink">
                      {candidate.drug_name}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {candidate.chembl_id}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="font-medium text-ink">
                      {candidate.gene_symbol}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {candidate.uniprot_accession}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p className="text-ink">{candidate.disease_name}</p>
                    <p className="mt-0.5 font-mono text-[11px] text-muted">
                      {candidate.disease_id}
                    </p>
                  </TableCell>
                  <TableCell>
                    <Badge
                      tone={candidateStateTone[candidate.conformal_state]}
                      size="sm"
                      dot
                    >
                      {candidateStateLabel(candidate.conformal_state)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatProbability(candidate.p_active)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    <p className="font-medium text-ink">
                      {formatAnchorScore(candidate.anchor_score)}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {candidate.anchor_tier}
                    </p>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatPhase(candidate.max_phase)}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      size="sm"
                      variant={selected ? "outline" : "ghost"}
                      aria-pressed={selected}
                      onClick={() => onSelect(candidate.candidate_id)}
                    >
                      {selected ? "Selected" : "Inspect"}
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      ) : (
        <div className="p-5">
          <EmptyState
            title={hasFilters ? emptyStates.noCandidates.title : "No candidates"}
            body={
              hasFilters
                ? emptyStates.noCandidates.body
                : "The candidate artifact did not return any pairs."
            }
            action={
              hasFilters ? (
                <Button variant="secondary" size="sm" onClick={onReset}>
                  <RotateCcw aria-hidden />
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        </div>
      )}
    </Card>
  );
}

function CandidateDetail({ candidate }: { candidate?: Candidate }) {
  if (!candidate) {
    return (
      <Card className="p-5">
        <EmptyState
          title="Choose a candidate"
          body="Select a row in the table to inspect its uncertainty, anchor, and retrieval route."
        />
      </Card>
    );
  }

  const policy = candidatePolicy(candidate);
  const stateLabel = candidateStateLabel(candidate.conformal_state);
  const setLabel = setLabels[candidateStateSet(candidate.conformal_state)];

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border/80 bg-[#f8fbfd] px-5 py-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={candidateStateTone[candidate.conformal_state]} dot>
            {stateLabel}
          </Badge>
          <Badge tone="blue">{candidate.anchor_tier} anchor</Badge>
          <Badge tone={policy.tone}>{policy.policy.replaceAll("_", " ")}</Badge>
        </div>
        <h2 className="mt-3 text-xl font-semibold leading-tight text-ink">
          {candidate.drug_name}
          <span className="mx-1.5 text-muted">→</span>
          {candidate.gene_symbol}
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          {candidate.disease_name} ·{" "}
          <span className="font-mono text-xs">{candidate.disease_id}</span>
        </p>
      </div>

      <div className="space-y-5 p-5">
        <div className="space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-muted">
                Classical baseline p(ACTIVE)
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatProbability(candidate.p_active)}
              </span>
            </div>
            <Progress
              value={(candidate.p_active ?? 0) * 100}
              tone="purple"
              className="mt-1.5"
              aria-label={`Classical baseline p(ACTIVE): ${formatProbability(candidate.p_active)}`}
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-muted">
                Curated disease anchor
              </span>
              <span className="font-semibold tabular-nums text-ink">
                {formatAnchorScore(candidate.anchor_score)}
              </span>
            </div>
            <Progress
              value={(candidate.anchor_score ?? 0) * 100}
              tone="blue"
              className="mt-1.5"
              aria-label={`Curated disease anchor score: ${formatAnchorScore(candidate.anchor_score)}`}
            />
          </div>
        </div>

        <div className="rounded-md border border-border/80 bg-[#f9fbfd] p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Route policy
          </p>
          <p className="mt-1 text-sm font-semibold text-ink">
            {policy.policy.replaceAll("_", " ")}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted">{policy.summary}</p>
          <p className="mt-2 text-[11px] leading-5 text-muted">
            {setLabel} + {policy.anchor} anchor tier. This is a deterministic
            routing decision, not a truth label.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
          <DetailItem label="Conformal set" value={candidate.conformal_set} />
          <DetailItem label="Max phase" value={formatPhase(candidate.max_phase)} />
          <DetailItem label="UniProt" value={candidate.uniprot_accession} mono />
          <DetailItem label="ChEMBL" value={candidate.chembl_id} mono />
          <DetailItem label="Target ID" value={candidate.target_id} mono />
          <DetailItem
            label="Target biotype"
            value={candidate.target_biotype.replaceAll("_", " ")}
          />
          <DetailItem
            label="Curated evidence"
            value={formatNumber(candidate.evidence_count)}
          />
          <DetailItem
            label="Novelty"
            value={formatNovelty(candidate.current_novelty)}
          />
          <DetailItem
            label="Name match"
            value={candidate.name_match}
          />
          <DetailItem
            label="Name source"
            value={candidate.drug_name_source}
          />
          <DetailItem
            label="Candidate ID"
            value={candidate.candidate_id}
            mono
            className="col-span-2"
          />
        </dl>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Search aliases
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {candidate.search_terms.map((term) => (
              <Badge key={term} tone="neutral" size="sm">
                {term}
              </Badge>
            ))}
          </div>
        </div>

        <p className="text-[11px] leading-5 text-muted">
          p(ACTIVE) and conformal state are stored Week 10 classical-baseline outputs. They are label-blind and separate from live Week 12 Fusion V1 scoring.
        </p>

        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link
              href={`/disease?q=${encodeURIComponent(candidate.disease_id)}`}
            >
              Open disease explorer
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/router">See routing policy</Link>
          </Button>
        </div>
      </div>
    </Card>
  );
}

function DetailItem({
  label,
  value,
  mono = false,
  className,
}: {
  label: string;
  value: string;
  mono?: boolean;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-[11px] font-medium uppercase tracking-wide text-muted">
        {label}
      </dt>
      <dd
        className={
          mono
            ? "mt-0.5 break-all font-mono text-[11px] text-ink"
            : "mt-0.5 text-ink"
        }
      >
        {value}
      </dd>
    </div>
  );
}

function CandidateDistribution({ data }: { data: CandidateListData }) {
  const total = candidateStateOrder.reduce(
    (sum, state) => sum + (data.state_counts?.[state] ?? 0),
    0,
  );

  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Uncertainty balance</h2>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            The set is sampled across three conformal states. This is not a
            performance metric.
          </p>
        </div>
        <Badge tone="neutral" size="sm">
          {formatNumber(total)} pairs
        </Badge>
      </div>

      <ul className="mt-4 space-y-3">
        {candidateStateOrder.map((state) => {
          const count = data.state_counts?.[state] ?? 0;
          const percent = total > 0 ? (count / total) * 100 : 0;
          return (
            <li key={state}>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                  <span
                    aria-hidden
                    className={`size-2 rounded-full ${stateBar[state]}`}
                  />
                  {candidateStateLabel(state)}
                </span>
                <span className="tabular-nums text-muted">
                  {formatNumber(count)} of {formatNumber(total)}
                </span>
              </div>
              <div
                className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#e7eef5]"
                aria-hidden
              >
                <div
                  className={`h-full rounded-full ${stateBar[state]}`}
                  style={{ width: `${percent}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 border-t border-border/80 pt-3 text-xs leading-5 text-muted">
        Anchor tiers in this artifact:{" "}
        {Object.entries(data.tier_counts ?? {})
          .map(([tier, count]) => `${tier} ${count}`)
          .join(" · ") || "none recorded"}
        .
      </p>
    </Card>
  );
}

function CandidateNotes({ notes }: { notes: string[] }) {
  if (!notes.length) {
    return null;
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-border/80 px-5 py-4">
        <ShieldCheck className="size-4 text-purple" aria-hidden />
        <h2 className="text-base font-semibold">Evidence notes</h2>
      </div>
      <ul className="grid gap-3 p-5 text-sm leading-6 text-muted md:grid-cols-2">
        {notes.map((note) => (
          <li key={note} className="flex gap-2">
            <span
              aria-hidden
              className="mt-2 size-1.5 shrink-0 rounded-full bg-purple"
            />
            <span>{publicText(note)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

