"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  Check,
  Database,
  Dna,
  FileText,
  FlaskConical,
  History,
  Network,
  Search,
  ShieldCheck,
  Target,
} from "lucide-react";

import { ApiErrorState } from "@/components/api-states";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { pageCopy } from "@/content/copy";
import { publicText } from "@/content/public-labels";
import type {
  ApiMeta,
  DiseaseDetailData,
  DiseaseSearchData,
} from "@/lib/api/client";

import { DiseaseGraph } from "./disease-graph";
import {
  buildDiseaseGraph,
  compoundEdgeKind,
  diseaseLabel,
  formatAssociationScore,
  formatCount,
  formatFraction,
  formatNovelty,
  formatScore,
} from "./disease-format";

const graphLegend = [
  { label: "Disease", swatch: "bg-ink", shape: "rounded-sm" },
  { label: "Curated protein", swatch: "bg-blue", shape: "rounded-full" },
  { label: "Measured compound", swatch: "bg-amber", shape: "rotate-45" },
  { label: "Curated association", swatch: "bg-blue", shape: "rounded-full" },
  { label: "Measured ACTIVE", swatch: "bg-teal", shape: "rounded-full" },
  { label: "Measured INACTIVE", swatch: "bg-red", shape: "rounded-full" },
];

export function DiseaseHeader() {
  const copy = pageCopy.disease;

  return (
    <PageHeader
      title={copy.title}
      description={copy.description}
      chips={[...copy.chips]}
    />
  );
}

export function DiseaseView({
  search,
  detail,
  meta,
  query,
  selectedId,
  isSearching = false,
  isDetailFetching = false,
  searchError,
  recentSearches = [],
  proteinLimit,
  compoundLimit,
  onQueryChange,
  onSearch,
  onSelectDisease,
  onClearHistory,
  onRetrySearch,
  onProteinLimitChange,
  onCompoundLimitChange,
}: {
  search: DiseaseSearchData;
  detail: DiseaseDetailData;
  meta: ApiMeta;
  query: string;
  selectedId?: string;
  isSearching?: boolean;
  isDetailFetching?: boolean;
  searchError?: unknown;
  recentSearches?: string[];
  proteinLimit: number;
  compoundLimit: number;
  onQueryChange: (value: string) => void;
  onSearch: (value: string) => void;
  onSelectDisease: (diseaseId: string) => void;
  onClearHistory?: () => void;
  onRetrySearch: () => void;
  onProteinLimitChange: (value: number) => void;
  onCompoundLimitChange: (value: number) => void;
}) {
  return (
    <div className="space-y-8">
      <DiseaseHeader />
      <DiseaseSearchPanel
        query={query}
        search={search}
        selectedId={selectedId}
        isSearching={isSearching}
        error={searchError}
        recentSearches={recentSearches}
        onQueryChange={onQueryChange}
        onSearch={onSearch}
        onSelectDisease={onSelectDisease}
        onClearHistory={onClearHistory}
        onRetry={onRetrySearch}
      />
      <DiseaseDetail
        detail={detail}
        meta={meta}
        isFetching={isDetailFetching}
        proteinLimit={proteinLimit}
        compoundLimit={compoundLimit}
        onProteinLimitChange={onProteinLimitChange}
        onCompoundLimitChange={onCompoundLimitChange}
      />
    </div>
  );
}

export function DiseaseSearchPanel({
  query,
  search,
  selectedId,
  isSearching = false,
  error,
  recentSearches = [],
  onQueryChange,
  onSearch,
  onSelectDisease,
  onClearHistory,
  onRetry,
}: {
  query: string;
  search?: DiseaseSearchData | null;
  selectedId?: string;
  isSearching?: boolean;
  error?: unknown;
  recentSearches?: string[];
  onQueryChange: (value: string) => void;
  onSearch: (value: string) => void;
  onSelectDisease: (diseaseId: string) => void;
  onClearHistory?: () => void;
  onRetry: () => void;
}) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(query);
  }

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border/80 px-5 py-4">
        <h2 className="text-base font-semibold text-ink">Find a disease</h2>
        <p className="mt-0.5 text-xs leading-5 text-muted">
          Search by name, Open Targets ID, or disease code.
        </p>
      </div>

      <div className="space-y-4 p-5">
        <form onSubmit={handleSubmit}>
          <Label htmlFor="disease-search" className="sr-only">
            Disease name or identifier
          </Label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative min-w-0 flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-soft"
                aria-hidden
              />
              <Input
                id="disease-search"
                value={query}
                onChange={(event) => onQueryChange(event.target.value)}
                placeholder="Disease name or identifier"
                className="pl-9"
                autoComplete="off"
              />
            </div>
            <Button type="submit" loading={isSearching} loadingLabel="Searching">
              <Search aria-hidden />
              Search
            </Button>
          </div>
        </form>

        {recentSearches.length ? (
          <div className="flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
            <span className="flex items-center gap-1.5 text-xs font-medium text-muted">
              <History className="size-3.5" aria-hidden />
              Recent
            </span>
            {recentSearches.map((item) => (
              <Button
                key={item}
                type="button"
                variant="quiet"
                size="sm"
                className="max-w-full"
                title={item}
                onClick={() => onSearch(item)}
              >
                <span className="truncate">{item}</span>
              </Button>
            ))}
            {onClearHistory ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClearHistory}
              >
                Clear
              </Button>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <ApiErrorState error={error} onRetry={onRetry} />
        ) : isSearching && !search ? (
          <div role="status" aria-live="polite" className="space-y-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : search && search.items.length > 0 ? (
          <div className="space-y-2">
            <p
              aria-live="polite"
              className="text-xs font-medium text-muted"
            >
              {search.count === search.total
                ? `${formatCount(search.total)} matching diseases`
                : `Showing ${formatCount(search.count)} of ${formatCount(
                    search.total,
                  )} matching diseases`}
            </p>
            <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {search.items.map((item) => {
                const selected = item.disease_id === selectedId;
                return (
                  <li key={item.disease_id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onSelectDisease(item.disease_id)}
                      className={`flex w-full items-start gap-3 rounded-lg border border-l-4 px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 ${
                        selected
                          ? "border-blue/40 border-l-blue bg-blue-soft/80"
                          : "border-border border-l-blue/30 bg-surface hover:border-blue/30 hover:bg-[#f8fbfd]"
                      }`}
                    >
                      <span
                        aria-hidden
                        className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? "bg-blue text-white"
                            : "bg-blue-soft text-blue"
                        }`}
                      >
                        <Dna className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">
                            {item.name}
                          </span>
                          <Badge tone={selected ? "blue" : "neutral"} size="sm">
                            {item.disease_id}
                          </Badge>
                        </span>
                        {item.description ? (
                          <span className="mt-1 line-clamp-2 block text-xs leading-5 text-muted">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      {selected ? (
                        <Check
                          className="mt-2 size-4 shrink-0 text-blue"
                          aria-hidden
                        />
                      ) : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : search ? (
          <EmptyState
            title="No disease matched that search"
            body="Try a broader name or a disease identifier."
            icon={Search}
          />
        ) : null}
      </div>
    </Card>
  );
}

export function DiseaseDetail({
  detail,
  proteinLimit,
  compoundLimit,
  onProteinLimitChange,
  onCompoundLimitChange,
}: {
  detail: DiseaseDetailData;
  meta: ApiMeta;
  isFetching?: boolean;
  proteinLimit: number;
  compoundLimit: number;
  onProteinLimitChange: (value: number) => void;
  onCompoundLimitChange: (value: number) => void;
}) {
  const graph = useMemo(() => buildDiseaseGraph(detail), [detail]);
  const [selectedAccession, setSelectedAccession] = useState<string | null>(
    null,
  );
  const selectedProtein =
    detail.proteins.find(
      (protein) => protein.uniprot_accession === selectedAccession,
    ) ?? detail.proteins[0];

  return (
    <div className="space-y-8">
      <Card className="p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue" size="sm" dot>
                Curated disease
              </Badge>
            </div>
            <h2 className="mt-2 text-2xl font-semibold leading-tight text-ink">
              {diseaseLabel(detail.disease)}
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {detail.disease.description ||
                "No description is available in the local disease metadata."}
            </p>
          </div>
          <dl className="grid shrink-0 gap-2 text-xs sm:grid-cols-2 lg:grid-cols-1">
            <div>
              <dt className="font-semibold uppercase tracking-wide text-muted">
                Disease ID
              </dt>
              <dd className="mt-0.5 break-all font-mono text-ink">
                {detail.disease.disease_id}
              </dd>
            </div>
            <div>
              <dt className="font-semibold uppercase tracking-wide text-muted">
                Code
              </dt>
              <dd className="mt-0.5 break-all font-mono text-ink">
                {detail.disease.code || "not available"}
              </dd>
            </div>
          </dl>

          <div className="shrink-0">
            <Button asChild>
              <Link
                href={`/candidates?disease_id=${encodeURIComponent(detail.disease.disease_id)}&disease_name=${encodeURIComponent(detail.disease.name)}`}
              >
                Review candidates for this disease
                <span aria-hidden> →</span>
              </Link>
            </Button>
            <p className="mt-2 max-w-52 text-xs leading-5 text-muted">
              Opens the disease-specific held-out pair pool for live Fusion V1 scoring.
            </p>
          </div>
        </div>
      </Card>

      <section aria-labelledby="disease-metrics-title" className="space-y-3">
        <SectionHeader
          id="disease-metrics-title"
          title="Curated disease evidence"
          description="All four metrics come from the Open Targets disease association table."
        />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <MetricCard
            label="Curated proteins"
            value={formatCount(detail.curated_proteins)}
            note="Open Targets"
            icon={Network}
            tone="blue"
          />
          <MetricCard
            label="Association rows"
            value={formatCount(detail.association_rows)}
            note="Overall direct"
            icon={Database}
            tone="blue"
          />
          <MetricCard
            label="Max association score"
            value={formatAssociationScore(detail.max_association_score)}
            note="Prioritisation signal"
            icon={Target}
            tone="blue"
          />
          <MetricCard
            label="Total evidence count"
            value={formatCount(detail.total_evidence_count)}
            note="Curated evidence"
            icon={FileText}
            tone="blue"
          />
        </div>
      </section>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">View limits</p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Applies to the graph and protein profile. The association table is
            unchanged.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-40">
            <Label htmlFor="protein-limit" className="text-xs">
              Proteins
            </Label>
            <Select
              value={String(proteinLimit)}
              onValueChange={(value) => onProteinLimitChange(Number(value))}
            >
              <SelectTrigger
                id="protein-limit"
                className="mt-1.5"
                aria-label="Proteins shown"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="3">3 proteins</SelectItem>
                <SelectItem value="6">6 proteins</SelectItem>
                <SelectItem value="9">9 proteins</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-48">
            <Label htmlFor="compound-limit" className="text-xs">
              Compounds per protein
            </Label>
            <Select
              value={String(compoundLimit)}
              onValueChange={(value) => onCompoundLimitChange(Number(value))}
            >
              <SelectTrigger
                id="compound-limit"
                className="mt-1.5"
                aria-label="Measured compounds per protein"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 compound</SelectItem>
                <SelectItem value="3">3 compounds</SelectItem>
                <SelectItem value="6">6 compounds</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-8">
          <Tabs defaultValue="graph">
            <TabsList>
              <TabsTrigger value="graph">Network graph</TabsTrigger>
              <TabsTrigger value="associations">Protein associations</TabsTrigger>
              <TabsTrigger value="profile">Protein profile</TabsTrigger>
            </TabsList>

            <TabsContent value="graph">
              {graph.counts.proteins === 0 ? (
                <EmptyState
                  title="No measured compound links"
                  body="This disease has no curated proteins in the selected slice."
                  icon={Network}
                />
              ) : (
                <DiseaseGraph graph={graph} />
              )}
              <p className="mt-3 text-xs leading-5 text-muted">
                The graph is a bounded neighbourhood under the selected limits,
                not the complete disease network. Hovering is not required:
                selecting a node shows the same identifiers in text.
              </p>
            </TabsContent>

            <TabsContent value="associations">
              <AssociationsTable detail={detail} />
            </TabsContent>

            <TabsContent value="profile">
              {selectedProtein ? (
                <ProteinProfile
                  protein={selectedProtein}
                  selectedAccession={selectedProtein.uniprot_accession}
                  proteins={detail.proteins}
                  onSelectProtein={setSelectedAccession}
                />
              ) : (
                <EmptyState
                  title="No protein profile available"
                  body="No measured compound links were found for the proteins in this slice."
                  icon={FlaskConical}
                />
              )}
            </TabsContent>
          </Tabs>
        </div>

        <aside
          aria-label="Disease context"
          className="min-w-0 space-y-4 xl:col-span-4"
        >
          <Card className="p-5">
            <h2 className="text-base font-semibold">Evidence legend</h2>
            <p className="mt-1 text-xs leading-5 text-muted">
              Colour and line style are paired with a text label in every view.
            </p>
            <ul className="mt-4 space-y-2.5">
              {graphLegend.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-2 text-xs font-medium text-muted"
                >
                  <span
                    aria-hidden
                    className={`size-2.5 ${item.swatch} ${item.shape}`}
                  />
                  {item.label}
                </li>
              ))}
            </ul>
            <div className="mt-4 rounded-md border border-border bg-[#f8fbfd] p-3">
              <p className="text-xs leading-5 text-muted">
                A measured INACTIVE link is an observed assay result. It is not
                a negative literature claim and not a disease verdict.
              </p>
            </div>
          </Card>

          <NotesCard
            notes={detail.notes ?? []}
            coverage={detail.coverage}
          />
        </aside>
      </div>
    </div>
  );
}

function AssociationsTable({ detail }: { detail: DiseaseDetailData }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-border/80 px-5 py-4">
        <p className="text-sm font-semibold text-ink">
          Protein associations
        </p>
        <p className="mt-0.5 text-xs leading-5 text-muted">
          Sorted by Open Targets association score. These are curated links,
          not measured compound labels.
        </p>
      </div>
      <Table>
        <TableCaption>
          Showing {formatCount(detail.associations.length)} of{" "}
          {formatCount(detail.association_total)} curated association rows.
          Association score is a prioritisation signal, not a causal
          probability. A score of 0.000 is a recorded value, not missing data;
          values below 0.001 are shown as &lt;0.001.
        </TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Gene</TableHead>
            <TableHead scope="col">UniProt</TableHead>
            <TableHead scope="col">Target ID</TableHead>
            <TableHead scope="col">Biotype</TableHead>
            <TableHead scope="col" className="min-w-[150px]">
              Association score
            </TableHead>
            <TableHead scope="col">Evidence</TableHead>
            <TableHead scope="col">Novelty</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {detail.associations.map((association) => (
            <TableRow key={`${association.uniprot_accession}-${association.target_id}`}>
              <TableCell className="font-semibold text-ink">
                {association.gene_symbol || "—"}
              </TableCell>
              <TableCell className="font-mono text-xs">
                {association.uniprot_accession}
              </TableCell>
              <TableCell className="font-mono text-xs">
                {association.target_id}
              </TableCell>
              <TableCell>{association.target_biotype || "—"}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Progress
                    value={(association.association_score ?? 0) * 100}
                    tone="blue"
                    aria-label={`Association score ${formatAssociationScore(
                      association.association_score,
                    )}`}
                    className="min-w-16"
                  />
                  <span className="w-12 text-right tabular-nums text-xs font-semibold text-ink">
                    {formatAssociationScore(association.association_score)}
                  </span>
                </div>
              </TableCell>
              <TableCell className="tabular-nums">
                {formatCount(association.evidence_count)}
              </TableCell>
              <TableCell className="tabular-nums">
                {formatNovelty(association.current_novelty)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function ProteinProfile({
  protein,
  selectedAccession,
  proteins,
  onSelectProtein,
}: {
  protein: DiseaseDetailData["proteins"][number];
  selectedAccession: string;
  proteins: DiseaseDetailData["proteins"];
  onSelectProtein: (accession: string) => void;
}) {
  const compounds = protein.compounds ?? [];

  return (
    <div className="space-y-4">
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 flex-1">
          <Label htmlFor="protein-profile" className="text-xs">
            Protein in the current graph
          </Label>
          <Select
            value={selectedAccession}
            onValueChange={onSelectProtein}
          >
            <SelectTrigger
              id="protein-profile"
              className="mt-1.5 sm:max-w-md"
              aria-label="Protein in the current graph"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {proteins.map((item) => (
                <SelectItem
                  key={item.uniprot_accession}
                  value={item.uniprot_accession}
                >
                  {item.gene_symbol || item.uniprot_accession} (
                  {item.uniprot_accession}) · score{" "}
                  {formatAssociationScore(item.association_score)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Badge tone="blue" size="sm" dot>
          Curated protein
        </Badge>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Gene"
          value={protein.gene_symbol || "—"}
          note={protein.uniprot_accession}
          icon={Network}
          tone="blue"
        />
        <MetricCard
          label="Association score"
          value={formatAssociationScore(protein.association_score)}
          note="Curated disease link"
          icon={Target}
          tone="blue"
        />
        <MetricCard
          label="Curated evidence"
          value={formatCount(protein.evidence_count)}
          note="Open Targets"
          icon={FileText}
          tone="blue"
        />
        <MetricCard
          label="Measured compounds"
          value={formatCount(protein.compound_count)}
          note="Total measured for this protein"
          icon={FlaskConical}
          tone="teal"
        />
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-border/80 px-5 py-4">
          <p className="text-sm font-semibold text-ink">
            Measured compounds
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Sorted by ACTIVE fraction and measurement count. The compound node
            stays separate from the curated disease link.
          </p>
        </div>
        {compounds.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="No measured compound links"
              body="No Network 1 rows were found for this protein."
              icon={FlaskConical}
            />
          </div>
        ) : (
          <Table>
            <TableCaption>
              A measured ACTIVE/INACTIVE label is an observed assay result in
              Network 1. It is not a human annotation of a retrieved
              publication.
            </TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Compound</TableHead>
                <TableHead scope="col">InChIKey</TableHead>
                <TableHead scope="col">Measurements</TableHead>
                <TableHead scope="col">ACTIVE</TableHead>
                <TableHead scope="col" className="min-w-[140px]">
                  ACTIVE fraction
                </TableHead>
                <TableHead scope="col">Median pChEMBL</TableHead>
                <TableHead scope="col">Exact obs.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {compounds.map((compound) => {
                const kind = compoundEdgeKind(compound.active_fraction);
                return (
                  <TableRow key={compound.pik}>
                    <TableCell className="font-semibold text-ink">
                      {compound.display_name || compound.name || "—"}
                    </TableCell>
                    <TableCell className="max-w-48 break-all font-mono text-xs">
                      {compound.pik}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCount(compound.n_measurements)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        tone={kind === "active" ? "teal" : "red"}
                        size="sm"
                        dot
                      >
                        {kind === "active" ? "ACTIVE" : "INACTIVE"}
                        {` · ${formatCount(compound.n_active)}`}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Progress
                          value={(compound.active_fraction ?? 0) * 100}
                          tone={kind === "active" ? "teal" : "red"}
                          aria-label={`ACTIVE fraction ${formatFraction(
                            compound.active_fraction,
                          )}`}
                          className="min-w-16"
                        />
                        <span className="w-12 text-right tabular-nums text-xs font-semibold text-ink">
                          {formatFraction(compound.active_fraction)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatScore(compound.median_p)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatCount(compound.n_exact)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}

function NotesCard({
  notes,
  coverage,
}: {
  notes: string[];
  coverage?: DiseaseDetailData["coverage"];
}) {
  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-purple" aria-hidden />
        <h2 className="text-base font-semibold">Evidence notes</h2>
      </div>
      <ul className="mt-3 space-y-2">
        {notes.map((note) => (
          <li key={note} className="flex gap-2 text-xs leading-5 text-muted">
            <span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-purple" />
            <span>{publicText(note)}</span>
          </li>
        ))}
      </ul>

      {coverage ? (
        <details className="mt-4 rounded-md border border-border bg-[#f8fbfd]">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-xs font-semibold text-ink [&::-webkit-details-marker]:hidden">
            <span className="flex items-center gap-2">
              <Database className="size-3.5 text-blue" aria-hidden />
              Network 2 coverage
            </span>
            <span className="font-normal text-muted">
              {formatCount(coverage.mapped_proteins)} /{" "}
              {formatCount(coverage.input_proteins)} mapped
            </span>
          </summary>
          <div className="space-y-3 border-t border-border p-3 text-xs leading-5 text-muted">
            <p>
              Global Open Targets {coverage.release} bridge; not specific to
              this disease.
            </p>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="font-semibold uppercase tracking-wide text-muted">
                  Outside bridge
                </dt>
                <dd className="mt-0.5 font-mono text-ink">
                  {formatCount(coverage.review_proteins)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-wide text-muted">
                  Diseases
                </dt>
                <dd className="mt-0.5 font-mono text-ink">
                  {formatCount(coverage.diseases)}
                </dd>
              </div>
              <div>
                <dt className="font-semibold uppercase tracking-wide text-muted">
                  Associations
                </dt>
                <dd className="mt-0.5 font-mono text-ink">
                  {formatCount(coverage.target_disease_pairs)}
                </dd>
              </div>
            </dl>
            <p>
              {formatCount(coverage.review_proteins)} input proteins are outside
              the high-confidence bridge:{" "}
              {formatCount(coverage.no_ensembl_mapping)} with no Ensembl mapping,{" "}
              {formatCount(coverage.no_open_targets_target)} with no Open Targets
              target, and {formatCount(coverage.one_to_many_unresolved)} with an
              unresolved one-to-many mapping.
            </p>
            <p>
              {formatCount(coverage.one_to_many_resolved)} of{" "}
              {formatCount(coverage.one_to_many_total)} one-to-many candidates
              were resolved by direct UniProt cross-reference.
            </p>
          </div>
        </details>
      ) : null}
    </Card>
  );
}

