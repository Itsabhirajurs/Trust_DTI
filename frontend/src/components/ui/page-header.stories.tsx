import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "./button";
import { PageHeader, SectionHeader } from "./page-header";

const meta = {
  title: "Components/PageHeader",
  component: PageHeader,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
  args: {
    title: "Candidate triage",
    description:
      "Compare nine label-blind candidate pairs with conformal uncertainty and curated anchor context.",
    chips: ["9 candidates", "Label-blind", "Uncertainty visible"],
  },
} satisfies Meta<typeof PageHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <div className="w-[900px]">
      <PageHeader
        {...args}
        actions={
          <>
            <Button variant="secondary">Routing policy</Button>
            <Button>Score a pair</Button>
          </>
        }
      />
    </div>
  ),
};

export const Section: Story = {
  render: () => (
    <div className="w-[900px]">
      <SectionHeader
        title="The locked policy table"
        description="Every combination of prediction set and anchor tier maps to exactly one policy."
        actions={<Button variant="secondary" size="sm">Download</Button>}
      />
    </div>
  ),
};
