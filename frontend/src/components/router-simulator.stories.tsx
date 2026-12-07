import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  routerPolicyFixture,
  routerSimulationFixture,
} from "../app/(app)/router/router-fixtures";
import { RouterSimulator } from "./router-simulator";

const meta = {
  title: "Domain/RouterSimulator",
  component: RouterSimulator,
  tags: ["autodocs"],
  parameters: {
    layout: "padded",
  },
  args: {
    sets: routerPolicyFixture.conformal_sets as { label: string; meaning: string }[],
    tiers: routerPolicyFixture.anchor_tiers,
    intents: routerPolicyFixture.intents,
    conformalSet: "UNCERTAIN",
    anchorTier: "STRONG",
    budget: 5,
    isPending: false,
    isFetching: false,
    onConformalSetChange: () => undefined,
    onAnchorTierChange: () => undefined,
    onBudgetChange: () => undefined,
    onRetry: () => undefined,
  },
  decorators: [
    (Story) => (
      <div className="w-[1000px] max-w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RouterSimulator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {
  args: {
    simulation: routerSimulationFixture,
  },
};

export const Loading: Story = {
  args: {
    simulation: undefined,
    isPending: true,
  },
};

export const ErrorState: Story = {
  args: {
    simulation: undefined,
    isPending: false,
    error: new Error("The router simulation could not be loaded."),
  },
};
