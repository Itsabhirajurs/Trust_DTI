import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  baselineRandomFixture,
  baselineTemporalFixture,
  fullFusionStatusFixture,
  fusionStatusFixture,
  modelEvidenceFixture,
  modelMetaFixture,
} from "./models-fixtures";
import { ModelsView } from "./models-view";

const meta = {
  title: "Pages/Model evidence",
  component: ModelsView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    evidence: modelEvidenceFixture,
    meta: modelMetaFixture,
    fusionStatus: fusionStatusFixture,
    fusionStatusPending: false,
    onRetryFusionStatus: () => undefined,
    fullFusionStatus: fullFusionStatusFixture,
    fullFusionStatusPending: false,
    onRetryFullFusionStatus: () => undefined,
    selectedSplit: "random",
    onSelectedSplitChange: () => undefined,
    baseline: baselineRandomFixture,
    baselinePending: false,
    baselineFetching: false,
    onRetryBaseline: () => undefined,
    isFetching: false,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ModelsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const TemporalBaseline: Story = {
  args: {
    selectedSplit: "temporal",
    baseline: baselineTemporalFixture,
  },
};

export const BaselineLoading: Story = {
  args: {
    baseline: undefined,
    baselinePending: true,
  },
};

export const StatusUnavailable: Story = {
  args: {
    fusionStatus: undefined,
    fusionStatusPending: false,
    fullFusionStatus: undefined,
    fullFusionStatusPending: false,
  },
};
