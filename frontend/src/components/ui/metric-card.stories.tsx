import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { FlaskConical, Gauge, ShieldCheck } from "lucide-react";

import { MetricCard } from "./metric-card";

const meta = {
  title: "Components/MetricCard",
  component: MetricCard,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    label: "Candidate pairs",
    value: "48",
    note: "Label-blind review set",
    tone: "teal",
  },
  argTypes: {
    tone: {
      control: "select",
      options: ["neutral", "blue", "teal", "amber", "red", "purple"],
    },
  },
} satisfies Meta<typeof MetricCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    icon: FlaskConical,
  },
};

export const Grid: Story = {
  render: () => (
    <div className="grid w-[760px] grid-cols-2 gap-3">
      <MetricCard
        label="Candidate pairs"
        value="48"
        note="Label-blind review set"
        tone="teal"
        icon={FlaskConical}
      />
      <MetricCard
        label="ROC-AUC"
        value="—"
        note="Random split · pilot"
        tone="blue"
        icon={Gauge}
      />
      <MetricCard
        label="Split-conformal coverage"
        value="—"
        note="Random split · pilot"
        tone="purple"
        icon={ShieldCheck}
        trend={{ direction: "flat", label: "Awaiting API" }}
      />
      <MetricCard
        label="Uncertain pairs"
        value="—"
        note="Conformal set"
        tone="amber"
      />
    </div>
  ),
};
