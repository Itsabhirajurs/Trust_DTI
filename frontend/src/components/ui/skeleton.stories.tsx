import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Skeleton, SkeletonText } from "./skeleton";

const meta = {
  title: "Components/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {
  args: {
    className: "h-4 w-64",
  },
};

export const TextBlock: Story = {
  render: () => (
    <div className="w-80">
      <SkeletonText lines={5} />
    </div>
  ),
};

export const CardSkeleton: Story = {
  render: () => (
    <div className="flex w-80 items-center gap-3 rounded-lg border border-border bg-white p-4">
      <Skeleton className="size-10 rounded-full" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-3 w-1/2" />
        <Skeleton className="h-3 w-3/4" />
        <Skeleton className="h-3 w-1/3" />
      </div>
    </div>
  ),
};
