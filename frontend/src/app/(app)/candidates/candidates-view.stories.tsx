import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { candidateListFixture, candidateMetaFixture } from "./candidates-fixtures";
import { CandidatesView } from "./candidates-view";

const meta = {
  title: "Pages/Candidate triage",
  component: CandidatesView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    data: candidateListFixture,
    meta: candidateMetaFixture,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CandidatesView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const Empty: Story = {
  args: {
    data: {
      ...candidateListFixture,
      total: 0,
      state_counts: {},
      tier_counts: {},
      items: [],
      notes: [],
    },
  },
};

export const Refreshing: Story = {
  args: {
    isFetching: true,
  },
};
