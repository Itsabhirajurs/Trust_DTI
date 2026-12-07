import type { DiseaseDetailData } from "@/lib/api/client";

type DiseaseCompound = NonNullable<
  DiseaseDetailData["proteins"][number]["compounds"]
>[number];

export type DiseaseGraphNodeKind = "disease" | "protein" | "compound";
export type DiseaseGraphEdgeKind = "curated" | "active" | "inactive";

export type DiseaseGraphNodeData = {
  id: string;
  label: string;
  kind: DiseaseGraphNodeKind;
  title: string;
  subtitle: string;
  detail: string;
};

export type DiseaseGraphEdgeData = {
  id: string;
  source: string;
  target: string;
  kind: DiseaseGraphEdgeKind;
  label: string;
};

export type DiseaseGraphElement =
  | {
      group: "nodes";
      data: DiseaseGraphNodeData;
      position: { x: number; y: number };
    }
  | {
      group: "edges";
      data: DiseaseGraphEdgeData;
    };

export type DiseaseGraphModel = {
  elements: DiseaseGraphElement[];
  counts: {
    proteins: number;
    compounds: number;
    curatedEdges: number;
    activeEdges: number;
    inactiveEdges: number;
  };
  summary: string;
};

export type DiseaseGraphSelection = {
  label: string;
  kind: DiseaseGraphNodeKind;
  title: string;
  subtitle: string;
  detail: string;
};

const DISEASE_X = 0;
const PROTEIN_X = 300;
const COMPOUND_X = 620;
const PROTEIN_GAP = 170;
const COMPOUND_GAP = 58;

export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toLocaleString("en-US");
}

export function formatScore(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(3);
}

export function formatAssociationScore(
  value: number | null | undefined,
): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  if (value === 0) {
    return "0.000";
  }
  if (value > 0 && value < 0.001) {
    return "<0.001";
  }
  return value.toFixed(3);
}

export function formatNovelty(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return value.toFixed(4);
}

export function formatFraction(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) {
    return "—";
  }
  return `${Math.round(value * 100)}%`;
}

export function truncateLabel(value: string, max: number): string {
  if (value.length <= max) {
    return value;
  }
  return `${value.slice(0, Math.max(max - 1, 1))}…`;
}

export function diseaseLabel(disease: DiseaseDetailData["disease"]): string {
  return disease.name || disease.disease_id;
}

export function compoundEdgeKind(
  activeFraction: number | null | undefined,
): DiseaseGraphEdgeKind {
  return activeFraction != null && activeFraction >= 0.5
    ? "active"
    : "inactive";
}

export function buildDiseaseGraph(detail: DiseaseDetailData): DiseaseGraphModel {
  const diseaseId = detail.disease.disease_id;
  const diseaseNodeId = `disease:${diseaseId}`;
  const elements: DiseaseGraphElement[] = [
    {
      group: "nodes",
      position: { x: DISEASE_X, y: 0 },
      data: {
        id: diseaseNodeId,
        label: truncateLabel(diseaseLabel(detail.disease), 30),
        kind: "disease",
        title: diseaseLabel(detail.disease),
        subtitle: diseaseId,
        detail: `${formatCount(detail.curated_proteins)} curated proteins · ${formatCount(
          detail.association_rows,
        )} association rows`,
      },
    },
  ];

  const proteinCount = detail.proteins.length;
  const compoundPositions = new Map<
    string,
    {
      compound: DiseaseCompound;
      ys: number[];
    }
  >();

  let curatedEdges = 0;

  detail.proteins.forEach((protein, proteinIndex) => {
    const proteinY =
      proteinCount > 1
        ? (proteinIndex - (proteinCount - 1) / 2) * PROTEIN_GAP
        : 0;
    const proteinNodeId = `protein:${protein.uniprot_accession}`;

    elements.push({
      group: "nodes",
      position: { x: PROTEIN_X, y: proteinY },
      data: {
        id: proteinNodeId,
        label: truncateLabel(
          protein.gene_symbol || protein.uniprot_accession,
          16,
        ),
        kind: "protein",
        title: protein.gene_symbol || protein.uniprot_accession,
        subtitle: protein.uniprot_accession,
        detail: `Association score ${formatAssociationScore(
          protein.association_score,
        )} · curated evidence ${formatCount(
          protein.evidence_count,
        )} · ${formatCount(protein.compound_count)} measured compounds total`,
      },
    });

    elements.push({
      group: "edges",
      data: {
        id: `curated:${protein.uniprot_accession}`,
        source: diseaseNodeId,
        target: proteinNodeId,
        kind: "curated",
        label: "Curated association",
      },
    });
    curatedEdges += 1;

    const compounds = protein.compounds ?? [];
    const compoundCount = compounds.length;
    compounds.forEach((compound, compoundIndex) => {
      const y =
        proteinY +
        (compoundCount > 1
          ? (compoundIndex - (compoundCount - 1) / 2) * COMPOUND_GAP
          : 0);
      const existing = compoundPositions.get(compound.pik);
      if (existing) {
        existing.ys.push(y);
      } else {
        compoundPositions.set(compound.pik, {
          compound,
          ys: [y],
        });
      }
    });
  });

  let activeEdges = 0;
  let inactiveEdges = 0;

  for (const [pik, entry] of compoundPositions) {
    const compoundNodeId = `compound:${pik}`;
    const compound = entry.compound;
    const y = entry.ys.reduce((sum, value) => sum + value, 0) / entry.ys.length;

    elements.push({
      group: "nodes",
      position: { x: COMPOUND_X, y },
      data: {
        id: compoundNodeId,
        label: truncateLabel(
          compound.display_name || compound.name || pik,
          20,
        ),
        kind: "compound",
        title: compound.display_name || compound.name || pik,
        subtitle: pik,
        detail: `Measurements ${formatCount(
          compound.n_measurements,
        )} · ACTIVE ${formatCount(compound.n_active)} (${formatFraction(
          compound.active_fraction,
        )}) · median pChEMBL ${formatScore(
          compound.median_p,
        )} · exact observations ${formatCount(compound.n_exact)}`,
      },
    });
  }

  detail.proteins.forEach((protein) => {
    const proteinNodeId = `protein:${protein.uniprot_accession}`;
    for (const compound of protein.compounds ?? []) {
      const kind = compoundEdgeKind(compound.active_fraction);
      elements.push({
        group: "edges",
        data: {
          id: `measured:${protein.uniprot_accession}:${compound.pik}`,
          source: proteinNodeId,
          target: `compound:${compound.pik}`,
          kind,
          label: kind === "active" ? "Measured ACTIVE" : "Measured INACTIVE",
        },
      });
      if (kind === "active") {
        activeEdges += 1;
      } else {
        inactiveEdges += 1;
      }
    }
  });

  const counts = {
    proteins: proteinCount,
    compounds: compoundPositions.size,
    curatedEdges,
    activeEdges,
    inactiveEdges,
  };

  return {
    elements,
    counts,
    summary:
      proteinCount === 0
        ? "No curated proteins are available in this slice."
        : `${plural(counts.proteins, "curated protein")} and ${plural(
            counts.compounds,
            "measured compound",
          )} in this slice. ${plural(
            counts.activeEdges,
            "ACTIVE measured link",
          )} and ${plural(
            counts.inactiveEdges,
            "INACTIVE measured link",
          )} are shown.`,
  };
}

function plural(count: number, singular: string, pluralForm = `${singular}s`) {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
