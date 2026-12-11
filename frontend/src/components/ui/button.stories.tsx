import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { ArrowRight, Download, Plus, Trash2 } from "lucide-react";

import { Button } from "./button";

const meta = {
  title: "Components/Button",
  component: Button,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    children: "Button",
    variant: "primary",
    size: "md",
  },
  argTypes: {
    variant: {
      control: "select",
      options: [
        "primary",
        "secondary",
        "ghost",
        "quiet",
        "danger",
        "outline",
        "link",
      ],
    },
    size: {
      control: "select",
      options: ["sm", "md", "lg", "icon", "icon-sm"],
    },
    loading: { control: "boolean" },
    disabled: { control: "boolean" },
    full: { control: "boolean" },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button>
        <Plus aria-hidden />
        Primary
      </Button>
      <Button variant="secondary">
        <Download aria-hidden />
        Secondary
      </Button>
      <Button variant="outline">Outline</Button>
      <Button variant="ghost">Ghost</Button>
      <Button variant="quiet">Quiet</Button>
      <Button variant="danger">
        <Trash2 aria-hidden />
        Danger
      </Button>
      <Button variant="link">Link</Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm">Small</Button>
      <Button size="md">Medium</Button>
      <Button size="lg">Large</Button>
      <Button size="icon" aria-label="Add">
        <Plus aria-hidden />
      </Button>
      <Button size="icon-sm" aria-label="Add small">
        <Plus aria-hidden />
      </Button>
    </div>
  ),
};

export const Loading: Story = {
  args: {
    loading: true,
    loadingLabel: "Scoring",
    children: "Score with Fusion V1",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    children: "Not available",
  },
};

export const WithIcon: Story = {
  args: {
    children: (
      <>
        Continue
        <ArrowRight aria-hidden />
      </>
    ),
  },
};
