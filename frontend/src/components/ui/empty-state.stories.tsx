import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Search, Sparkles } from "lucide-react";

import { Button } from "./button";
import { EmptyState } from "./empty-state";

const meta = {
  title: "Components/EmptyState",
  component: EmptyState,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    title: "No disease selected",
    body: "Search for a disease to see its anchor tier, linked compounds, and evidence mix.",
    icon: Search,
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithAction: Story = {
  args: {
    title: "No score yet",
    body: "Select a pair to see the result contract.",
    icon: Sparkles,
    action: <Button size="sm">Clear filters</Button>,
  },
};
