import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { candidateListFixture } from "../candidates/candidates-fixtures";
import {
  routerMetaFixture,
  routerPolicyFixture,
  routerSimulationFixture,
  routerStopSimulationFixture,
} from "./router-fixtures";
import { RouterView } from "./router-view";

const meta = {
  title: "Pages/Evidence router",
  component: RouterView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    policy: routerPolicyFixture,
    meta: routerMetaFixture,
    conformalSet: "UNCERTAIN",
    anchorTier: "STRONG",
    budget: 5,
    simulation: routerSimulationFixture,
    simulationPending: false,
    simulationFetching: false,
    onConformalSetChange: () => undefined,
    onAnchorTierChange: () => undefined,
    onBudgetChange: () => undefined,
    onRetrySimulation: () => undefined,
    candidates: candidateListFixture,
    candidatesPending: false,
    onRetryCandidates: () => undefined,
    isFetching: false,
    showHistoricalPilot: false,
    evidenceRunPending: false,
    onRetryEvidenceRun: () => undefined,
    onAnnotateEvidence: async () => undefined,
    isAnnotating: false,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RouterView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const StopPolicy: Story = {
  args: {
    conformalSet: "INACTIVE",
    simulation: routerStopSimulationFixture,
  },
};

export const LoadingCandidates: Story = {
  args: {
    candidates: undefined,
    candidatesPending: true,
  },
};
