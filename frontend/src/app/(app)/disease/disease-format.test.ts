import { describe, expect, it } from "vitest";

import type { DiseaseDetailData } from "@/lib/api/client";

import {
  buildDiseaseGraph,
  compoundEdgeKind,
  formatAssociationScore,
  formatCount,
  formatFraction,
  formatNovelty,
  formatScore,
  truncateLabel,
} from "./disease-format";

const detail: DiseaseDetailData = {
  disease: {
    disease_id: "EFO_TEST",
    name: "test disease",
    code: "EFO_TEST",
    description: "A fixture disease.",
  },
  curated_proteins: 2,
  association_rows: 2,
  max_association_score: 0.5,
  total_evidence_count: 3,
  associations: [],
  association_total: 2,
  proteins: [
    {
      gene_symbol: "AAA",
      uniprot_accession: "P11111",
      association_score: 0.5,
      evidence_count: 2,
      compound_count: 2,
      compounds: [
        {
          pik: "COMPOUND-A",
          name: "",
          display_name: "Compound A",
          n_measurements: 2,
          n_active: 2,
          active_fraction: 1,
          median_p: 7.1234,
          n_exact: 2,
        },
        {
          pik: "COMPOUND-B",
          name: "",
          display_name: "Compound B",
          n_measurements: 5,
          n_active: 1,
          active_fraction: 0.2,
          median_p: 5.5,
          n_exact: 1,
        },
      ],
    },
    {
      gene_symbol: "BBB",
      uniprot_accession: "P22222",
      association_score: 0.25,
      evidence_count: 1,
      compound_count: 2,
      compounds: [
        {
          pik: "COMPOUND-A",
          name: "",
          display_name: "Compound A",
          n_measurements: 2,
          n_active: 2,
          active_fraction: 1,
          median_p: 7.1234,
          n_exact: 2,
        },
        {
          pik: "COMPOUND-C",
          name: "",
          display_name: "Compound C",
          n_measurements: 1,
          n_active: 1,
          active_fraction: 0.5,
          median_p: 6,
          n_exact: 1,
        },
      ],
    },
  ],
  notes: [],
};

describe("disease formatting", () => {
  it("formats counts, scores and fractions without inventing values", () => {
    expect(formatCount(1234)).toBe("1,234");
    expect(formatCount(null)).toBe("—");
    expect(formatScore(0.33413)).toBe("0.334");
    expect(formatScore(undefined)).toBe("—");
    expect(formatAssociationScore(null)).toBe("—");
    expect(formatAssociationScore(0)).toBe("0.000");
    expect(formatAssociationScore(0.0004)).toBe("<0.001");
    expect(formatAssociationScore(0.001)).toBe("0.001");
    expect(formatAssociationScore(0.33413)).toBe("0.334");
    expect(formatNovelty(0.0008234)).toBe("0.0008");
    expect(formatFraction(0.875)).toBe("88%");
  });

  it("truncates long labels and uses a half threshold for measured links", () => {
    expect(truncateLabel("bilateral breast cancer", 12)).toBe("bilateral b…");
    expect(compoundEdgeKind(0.5)).toBe("active");
    expect(compoundEdgeKind(0.4999)).toBe("inactive");
    expect(compoundEdgeKind(null)).toBe("inactive");
  });

  it("builds layered nodes, deduplicates compounds and counts each link", () => {
    const graph = buildDiseaseGraph(detail);
    const nodes = graph.elements.flatMap((element) =>
      element.group === "nodes" ? [element] : [],
    );
    const edges = graph.elements.flatMap((element) =>
      element.group === "edges" ? [element] : [],
    );

    expect(nodes).toHaveLength(6);
    expect(edges).toHaveLength(6);
    expect(graph.counts).toEqual({
      proteins: 2,
      compounds: 3,
      curatedEdges: 2,
      activeEdges: 3,
      inactiveEdges: 1,
    });
    expect(
      nodes.find((node) => node.data.id === "compound:COMPOUND-A")?.position.x,
    ).toBe(620);
    expect(
      nodes.filter((node) => node.data.kind === "compound"),
    ).toHaveLength(3);
    expect(graph.summary).toContain("2 curated proteins");
    expect(graph.summary).toContain("3 ACTIVE measured links");
    expect(graph.summary).toContain("1 INACTIVE measured link");
  });

  it("returns an informative summary when no proteins are available", () => {
    const graph = buildDiseaseGraph({
      ...detail,
      proteins: [],
      curated_proteins: 0,
      association_rows: 0,
    });

    expect(graph.elements).toHaveLength(1);
    expect(graph.summary).toBe(
      "No curated proteins are available in this slice.",
    );
  });
});
