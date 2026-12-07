import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ApiError } from "@/lib/api/client";

import { ApiErrorState, ApiLoadingState } from "./api-states";

const meta = {
  title: "Components/ApiStates",
  component: ApiLoadingState,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  decorators: [
    (Story) => (
      <div className="w-[560px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ApiLoadingState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loading: Story = {};

export const ArtifactMissing: Story = {
  render: () => (
    <ApiErrorState
      error={
        new ApiError("Fusion V1 reproduction artifacts are unavailable.", {
          status: 503,
          code: "artifact_missing",
          requestId: "demo-request",
        })
      }
      onRetry={() => undefined}
    />
  ),
};
