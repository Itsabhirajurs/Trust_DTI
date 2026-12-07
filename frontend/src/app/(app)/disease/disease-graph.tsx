"use client";

import { useEffect, useRef, useState } from "react";
import type cytoscape from "cytoscape";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import type {
  DiseaseGraphModel,
  DiseaseGraphNodeKind,
  DiseaseGraphSelection,
} from "./disease-format";

const nodeTone: Record<
  DiseaseGraphNodeKind,
  { label: string; tone: "ink" | "blue" | "amber" }
> = {
  disease: { label: "Disease", tone: "ink" },
  protein: { label: "Curated protein", tone: "blue" },
  compound: { label: "Measured compound", tone: "amber" },
};

const graphStyles = [
  {
    selector: "node",
    style: {
      "background-color": "#ffffff",
      "border-color": "#ffffff",
      "border-width": 2,
      label: "data(label)",
      color: "#183153",
      "font-size": 11,
      "font-weight": 600,
      "text-valign": "bottom",
      "text-halign": "center",
      "text-margin-y": 7,
      "text-wrap": "wrap",
      "text-max-width": 120,
      "text-background-color": "#ffffff",
      "text-background-opacity": 0.84,
      "text-background-padding": 2,
      width: 24,
      height: 24,
      "overlay-opacity": 0,
    },
  },
  {
    selector: 'node[kind = "disease"]',
    style: {
      "background-color": "#183153",
      color: "#ffffff",
      shape: "round-rectangle",
      width: 132,
      height: 44,
      "font-size": 12,
      "text-valign": "center",
      "text-margin-y": 0,
      "text-max-width": 112,
      "text-background-opacity": 0,
      "border-width": 0,
    },
  },
  {
    selector: 'node[kind = "protein"]',
    style: {
      "background-color": "#2876b9",
    },
  },
  {
    selector: 'node[kind = "compound"]',
    style: {
      "background-color": "#d99235",
      shape: "round-diamond",
      width: 22,
      height: 22,
    },
  },
  {
    selector: "node:selected",
    style: {
      "border-color": "#183153",
      "border-width": 4,
    },
  },
  {
    selector: "edge",
    style: {
      width: 1.6,
      "curve-style": "bezier",
      "line-color": "#9aa9b8",
      opacity: 0.9,
    },
  },
  {
    selector: 'edge[kind = "curated"]',
    style: {
      "line-color": "#2876b9",
      "line-style": "dashed",
    },
  },
  {
    selector: 'edge[kind = "active"]',
    style: {
      "line-color": "#159b85",
      width: 2.2,
    },
  },
  {
    selector: 'edge[kind = "inactive"]',
    style: {
      "line-color": "#b24a4a",
      "line-style": "dashed",
    },
  },
] as cytoscape.StylesheetJson;

export function DiseaseGraph({ graph }: { graph: DiseaseGraphModel }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);
  const [selected, setSelected] = useState<DiseaseGraphSelection | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let cy: cytoscape.Core | null = null;
    let observer: ResizeObserver | null = null;

    async function initialise() {
      const cytoscapeInstance = (await import("cytoscape")).default;
      if (cancelled || !containerRef.current) {
        return;
      }

      cy = cytoscapeInstance({
        container: containerRef.current,
        elements: graph.elements as cytoscape.ElementDefinition[],
        style: graphStyles,
        layout: {
          name: "preset",
          fit: true,
          padding: 48,
        },
        minZoom: 0.35,
        maxZoom: 2.5,
        wheelSensitivity: 0.15,
        boxSelectionEnabled: false,
        selectionType: "single",
      });

      cy.on("tap", "node", (event) => {
        const node = event.target;
        setSelected({
          label: String(node.data("label") ?? ""),
          kind: node.data("kind") as DiseaseGraphNodeKind,
          title: String(node.data("title") ?? node.data("label") ?? ""),
          subtitle: String(node.data("subtitle") ?? ""),
          detail: String(node.data("detail") ?? ""),
        });
      });

      cy.on("tap", (event) => {
        if (event.target === cy) {
          setSelected(null);
        }
      });

      observer = new ResizeObserver(() => {
        cy?.resize();
      });
      observer.observe(containerRef.current);
      cyRef.current = cy;
    }

    setSelected(null);
    setFailed(false);
    initialise().catch(() => {
      if (!cancelled) {
        setFailed(true);
      }
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      cy?.destroy();
      cyRef.current = null;
    };
  }, [graph]);

  function zoomBy(factor: number) {
    const cy = cyRef.current;
    if (!cy) {
      return;
    }
    cy.zoom({
      level: cy.zoom() * factor,
      renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
    });
  }

  function fitGraph() {
    cyRef.current?.fit(undefined, 48);
  }

  function clearSelection() {
    setSelected(null);
    cyRef.current?.$(":selected").unselect();
  }

  const selectionTone = selected ? nodeTone[selected.kind] : null;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-border/80 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">
            Disease evidence neighbourhood
          </p>
          <p className="mt-0.5 text-xs leading-5 text-muted">
            Disease to protein is curated. Protein to compound is a measured
            assay label. Select a node for its identifiers.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Zoom in"
            onClick={() => zoomBy(1.25)}
          >
            <ZoomIn aria-hidden />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Zoom out"
            onClick={() => zoomBy(0.8)}
          >
            <ZoomOut aria-hidden />
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="icon"
            aria-label="Fit graph"
            onClick={fitGraph}
          >
            <Maximize2 aria-hidden />
          </Button>
        </div>
      </div>

      <div className="surface-grid relative min-h-[520px]">
        <div
          ref={containerRef}
          role="img"
          aria-label={graph.summary}
          className="h-[520px] w-full"
        />
        {failed ? (
          <div className="absolute inset-0 flex items-center justify-center bg-surface/92 p-6 text-center">
            <div className="max-w-sm">
              <p className="text-sm font-semibold text-ink">
                The interactive graph could not render.
              </p>
              <p className="mt-1 text-sm leading-6 text-muted">
                The protein association and protein profile tabs show the same
                evidence in accessible tables.
              </p>
            </div>
          </div>
        ) : null}
      </div>

      <div className="border-t border-border/80 px-5 py-4">
        {selected && selectionTone ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={selectionTone.tone} size="sm" dot>
                  {selectionTone.label}
                </Badge>
                <p className="text-sm font-semibold text-ink">
                  {selected.title}
                </p>
              </div>
              <p className="mt-1 break-all text-xs text-muted">
                {selected.subtitle}
              </p>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                {selected.detail}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearSelection}
            >
              Clear
            </Button>
          </div>
        ) : (
          <p className="text-sm text-muted">
            Select a node to see its identifier and measured details. The
            graph is a bounded slice under the current controls.
          </p>
        )}
      </div>
    </Card>
  );
}
