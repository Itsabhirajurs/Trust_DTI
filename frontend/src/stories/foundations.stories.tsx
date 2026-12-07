import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import {
  motionTokens,
  palette,
  semanticColours,
  typeScale,
} from "../lib/design-tokens";

function PaletteGallery() {
  return (
    <div className="w-[920px] space-y-4">
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
        {palette.map((colour) => (
          <div
            key={colour.token}
            className="overflow-hidden rounded-md border border-border bg-white"
          >
            <div
              className="h-16"
              style={{ backgroundColor: colour.value }}
              aria-hidden
            />
            <div className="p-3">
              <p className="text-sm font-semibold text-ink">{colour.name}</p>
              <p className="font-mono text-[11px] text-muted">{colour.value}</p>
              <p className="mt-1 text-[11px] leading-4 text-muted">
                {colour.use}
              </p>
            </div>
          </div>
        ))}
      </div>
      <Card className="flex items-center justify-between gap-4 p-4">
        <div>
          <p className="text-sm font-semibold text-ink">Semantic evidence</p>
          <p className="text-xs text-muted">Never colour-only.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {semanticColours.map((colour) => (
            <Badge
              key={colour.name}
              tone={
                colour.name === "Measured"
                  ? "teal"
                  : colour.name === "Curated"
                    ? "blue"
                    : colour.name === "Predicted"
                      ? "purple"
                      : colour.name === "Uncertain"
                        ? "amber"
                        : "red"
              }
              dot
            >
              {colour.name}
            </Badge>
          ))}
        </div>
      </Card>
    </div>
  );
}

function TypeGallery() {
  return (
    <div className="w-[920px] divide-y divide-border rounded-lg border border-border bg-white">
      {typeScale.map((type) => (
        <div
          key={type.name}
          className="flex items-baseline justify-between gap-4 p-4"
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              {type.name} · {type.size}px
            </p>
            <p className={`mt-1 text-ink ${type.className}`}>{type.sample}</p>
          </div>
          <code className="rounded bg-[#f4f7fa] px-2 py-1 font-mono text-[11px] text-muted">
            {type.className}
          </code>
        </div>
      ))}
    </div>
  );
}

function MotionGallery() {
  return (
    <div className="w-[920px] space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {motionTokens.map((token) => (
          <Card key={token.name} className="p-4">
            <p className="text-sm font-semibold text-ink">{token.name}</p>
            <p className="mt-1 font-mono text-xs text-blue">
              {token.duration}ms
            </p>
            <p className="mt-1 text-[11px] leading-5 text-muted">{token.use}</p>
          </Card>
        ))}
      </div>
      <Card className="p-5">
        <p className="text-sm font-semibold text-ink">Reduced motion</p>
        <p className="mt-1 text-sm leading-6 text-muted">
          All animation and transition durations collapse to 0.001ms when
          <code className="mx-1 rounded bg-[#f4f7fa] px-1 py-0.5 font-mono text-[11px]">
            prefers-reduced-motion: reduce
          </code>
          is set.
        </p>
      </Card>
    </div>
  );
}

const meta = {
  title: "Foundations/Overview",
  component: PaletteGallery,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof PaletteGallery>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Palette: Story = {
  render: () => <PaletteGallery />,
};

export const Type: Story = {
  render: () => <TypeGallery />,
};

export const Motion: Story = {
  render: () => <MotionGallery />,
};
