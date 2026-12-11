import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  ChartPlaceholder,
  FilterBar,
  GraphPlaceholder,
  ProvenanceLegend,
  TableSkeleton,
} from "./wireframe";

const meta = {
  title: "Domain/Wireframes",
  component: ChartPlaceholder,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof ChartPlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Charts: Story = {
  render: () => (
    <div className="grid w-[900px] gap-4 lg:grid-cols-2">
      <ChartPlaceholder
        title="Evidence by provenance"
        description="Line chart placeholder."
        variant="line"
      />
      <ChartPlaceholder
        title="Evidence mix"
        description="Donut chart placeholder."
        variant="donut"
      />
    </div>
  ),
};

export const EvidenceNetwork: Story = {
  render: () => (
    <div className="w-[900px]">
      <GraphPlaceholder />
    </div>
  ),
};

export const TablesAndFilters: Story = {
  render: () => (
    <div className="w-[900px] space-y-4">
      <FilterBar />
      <TableSkeleton />
    </div>
  ),
};

export const Legend: Story = {
  render: () => (
    <div className="rounded-lg border border-border bg-white p-5">
      <ProvenanceLegend />
    </div>
  ),
};
