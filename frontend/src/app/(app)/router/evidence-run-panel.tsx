"use client";

import { useState } from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import type { DiseaseEvidenceRun, EvidenceArticle } from "@/lib/api/client";

type Props = {
  run: DiseaseEvidenceRun;
  onAnnotate: (recordId: string, directionLabel: "SUPPORT" | "CONTRADICT" | "UNKNOWN", reviewerNote: string) => Promise<void>;
  isAnnotating: boolean;
};

export function EvidenceRunPanel({ run, onAnnotate, isAnnotating }: Props) {
  return (
    <section className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal" dot>Live retrieval run</Badge>
          <span className="font-mono text-xs text-muted">{run.run_id}</span>
        </div>
        <h2 className="mt-2 text-lg font-semibold text-ink">Retrieved evidence for {run.candidate.disease_name}</h2>
        <p className="text-sm text-muted">
          {run.candidate.drug_name} → {run.candidate.gene_symbol} · {run.candidate.uniprot_accession}
        </p>
      </div>

      <Card className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Fusion V1 P(ACTIVE)" value={(run.model_prediction.p_active * 100).toFixed(2) + "%"} />
        <Metric label="Predicted label" value={run.model_prediction.predicted_label} />
        <Metric label="Conformal set" value={run.model_prediction.conformal_set_text} />
        <Metric label="Router policy" value={run.routing.policy.replaceAll("_", " ")} />
        <div className="sm:col-span-2 xl:col-span-4 text-xs leading-5 text-muted">
          {run.routing.rationale} Model: {run.model_prediction.model_id}; split: {run.model_prediction.split}. This is a row-capped research pilot prediction, not proof of binding or therapeutic effect.
        </div>
      </Card>

      {run.routing.manual_override ? (
        <Card className="border-amber/40 bg-amber-soft/30 p-4">
          <p className="text-sm font-semibold text-ink">Manual STOP override applied</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            The model&apos;s prediction and automatic STOP policy were preserved. The reviewer explicitly requested a limited search for counter-evidence and general context.
          </p>
        </Card>
      ) : null}

      <Card className="space-y-2 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-ink">Europe PMC retrieval execution</h3>
          <Badge tone="blue">{run.budget.strategy} strategy</Badge>
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          <Metric label="Queries executed" value={String(run.budget.queries_run)} />
          <Metric label="Publications returned" value={String(run.budget.documents_returned)} />
          <Metric label="Document cap" value={String(run.budget.requested_cap)} />
        </div>
        <p className="text-xs leading-5 text-muted">
          Intent budget: {Object.entries(run.budget.intent_allocations).map(([key, value]) => `${key.replaceAll("_", " ")} ${value}`).join(" · ") || "No slots allocated"}.
          Retrieved papers start UNANNOTATED. Query intent does not decide whether a paper supports or contradicts the candidate.
        </p>
      </Card>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold text-ink">Retrieved publications · human review</h3>
          <Badge tone="neutral">{run.records.length} records</Badge>
        </div>
        {run.records.length ? (
          <div className="space-y-3">
            {run.records.map((record) => (
              <ArticleReviewCard
                key={record.record_id}
                record={record}
                onAnnotate={onAnnotate}
                isAnnotating={isAnnotating}
              />
            ))}
          </div>
        ) : (
          <Card className="p-5">
            <p className="font-medium text-ink">No publications were returned for this candidate.</p>
            <p className="mt-1 text-sm text-muted">This means the current Europe PMC queries found no matching records. It is not evidence that no literature exists or that the interaction is false.</p>
          </Card>
        )}
        {run.failures.length ? (
          <Card className="border-amber/40 p-4">
            <h4 className="font-semibold text-ink">Search warnings</h4>
            {run.failures.map((failure, index) => (
              <p key={index} className="mt-1 text-xs leading-5 text-muted">
                {failure.intent}: {failure.error_type} — {failure.error}
              </p>
            ))}
          </Card>
        ) : null}
      </div>

      <Card className="p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-purple" />
          <h3 className="font-semibold text-ink">Scientific review boundary</h3>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-muted">
          {run.notes.map((note) => <li key={note}>{note}</li>)}
        </ul>
      </Card>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 break-words text-base font-semibold text-ink">{value}</p>
    </div>
  );
}

function ArticleReviewCard({
  record,
  onAnnotate,
  isAnnotating,
}: {
  record: EvidenceArticle;
  onAnnotate: Props["onAnnotate"];
  isAnnotating: boolean;
}) {
  const [label, setLabel] = useState<"SUPPORT" | "CONTRADICT" | "UNKNOWN">(
    record.direction_label ?? "UNKNOWN",
  );
  const [note, setNote] = useState(record.reviewer_note ?? "");
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone={record.annotation_status === "ANNOTATED" ? "teal" : "amber"}>
          {record.annotation_status === "ANNOTATED" ? record.direction_label : "UNANNOTATED"}
        </Badge>
        <div className="flex flex-wrap gap-1">
          {record.retrieval_intents.map((intent) => <Badge key={intent} tone="blue">{intent.replaceAll("_", " ")}</Badge>)}
        </div>
      </div>
      <h4 className="font-semibold leading-6 text-ink">{record.title || "Untitled publication"}</h4>
      <p className="text-xs text-muted">
        {[record.author_string, record.journal, record.publication_year].filter(Boolean).join(" · ")}
      </p>
      {record.abstract ? (
        <details className="rounded-md bg-surface-subtle p-3">
          <summary className="cursor-pointer text-xs font-semibold text-ink">Read abstract</summary>
          <p className="mt-2 whitespace-pre-wrap text-xs leading-5 text-muted">{record.abstract}</p>
        </details>
      ) : null}
      <a href={record.source_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-blue hover:underline">
        Open publication <ExternalLink className="size-3" />
      </a>
      <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[160px_1fr_auto] sm:items-end">
        <div className="space-y-1">
          <Label htmlFor={`label-${record.record_id}`}>Human evidence label</Label>
          <select
            id={`label-${record.record_id}`}
            className="h-9 w-full rounded-md border border-border bg-surface px-2 text-sm"
            value={label}
            onChange={(event) => {
              setLabel(event.target.value as typeof label);
              setSaved(false);
            }}
          >
            <option value="SUPPORT">SUPPORT</option>
            <option value="CONTRADICT">CONTRADICT</option>
            <option value="UNKNOWN">UNKNOWN</option>
          </select>
        </div>
        <div className="space-y-1">
          <Label htmlFor={`note-${record.record_id}`}>Reviewer note</Label>
          <Input id={`note-${record.record_id}`} value={note} onChange={(event) => { setNote(event.target.value); setSaved(false); }} placeholder="Why does this publication support, contradict or remain unknown?" />
        </div>
        <Button
          size="sm"
          onClick={async () => {
            setSaved(false);
            setSaveError("");
            try {
              await onAnnotate(record.record_id, label, note);
              setSaved(true);
            } catch (error) {
              setSaveError(error instanceof Error ? error.message : "The annotation could not be saved.");
            }
          }}
          loading={isAnnotating}
          disabled={isAnnotating}
        >
          Save review
        </Button>
      </div>
      {saved ? <p className="text-xs font-medium text-teal">Human annotation saved.</p> : null}
      {saveError ? <p role="alert" className="text-xs text-red-700">{saveError}</p> : null}
    </Card>
  );
}
