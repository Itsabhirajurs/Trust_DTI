import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  aboutDegradedHealthFixture,
  aboutFusionStatusFixture,
  aboutHealthFixture,
  aboutMetaFixture,
  aboutMissingFusionFixture,
  aboutOverviewFixture,
} from "./about-fixtures";
import { AboutView } from "./about-view";

const meta = {
  title: "Pages/About & boundaries",
  component: AboutView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    health: aboutHealthFixture,
    healthPending: false,
    fusionStatus: aboutFusionStatusFixture,
    fusionPending: false,
    overview: aboutOverviewFixture,
    overviewPending: false,
    meta: aboutMetaFixture,
    onRetry: () => undefined,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AboutView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const LoadingStatus: Story = {
  args: {
    health: null,
    healthPending: true,
    fusionStatus: null,
    fusionPending: true,
    overview: null,
    overviewPending: true,
    meta: null,
  },
};

export const ApiUnavailable: Story = {
  args: {
    health: null,
    healthPending: false,
    healthError: new Error("Local API unavailable"),
    fusionStatus: null,
    fusionPending: false,
    fusionError: new Error("Fusion status unavailable"),
    overview: null,
    overviewPending: false,
    overviewError: new Error("Overview unavailable"),
    meta: null,
  },
};

export const DegradedArtifacts: Story = {
  args: {
    health: aboutDegradedHealthFixture,
    fusionStatus: aboutMissingFusionFixture,
  },
};
