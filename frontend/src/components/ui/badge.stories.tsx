import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Badge } from "./badge";

const meta = {
  title: "Components/Badge",
  component: Badge,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    children: "Measured",
    tone: "teal",
    dot: true,
  },
  argTypes: {
    tone: {
      control: "select",
      options: ["neutral", "blue", "teal", "amber", "red", "purple", "ink"],
    },
    size: {
      control: "select",
      options: ["sm", "md", "lg"],
    },
    dot: { control: "boolean" },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Measured: Story = {};

export const Tones: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone="neutral" dot>
        Neutral
      </Badge>
      <Badge tone="blue" dot>
        Curated
      </Badge>
      <Badge tone="teal" dot>
        Measured
      </Badge>
      <Badge tone="amber" dot>
        Uncertain
      </Badge>
      <Badge tone="red" dot>
        Negative
      </Badge>
      <Badge tone="purple" dot>
        Predicted
      </Badge>
      <Badge tone="ink" dot>
        Ink
      </Badge>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge size="sm">Small</Badge>
      <Badge size="md">Medium</Badge>
      <Badge size="lg">Large</Badge>
    </div>
  ),
};
