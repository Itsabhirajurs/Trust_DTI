import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ApiError } from "@/lib/api/client";

import {
  healthFixture,
  overviewFixture,
  overviewMetaFixture,
} from "./overview-fixtures";
import { OverviewSections, OverviewView } from "./overview-view";

const meta = {
  title: "Pages/Overview",
  component: OverviewView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    overview: overviewFixture,
    health: healthFixture,
    meta: overviewMetaFixture,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof OverviewView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const ArtifactHealthMissing: Story = {
  render: () => (
    <OverviewSections
      overview={overviewFixture}
      meta={overviewMetaFixture}
      healthError={
        new ApiError("Release artifact health is unavailable.", {
          status: 503,
          code: "artifact_missing",
          requestId: "storybook-health",
        })
      }
      onRetryHealth={() => undefined}
    />
  ),
};
