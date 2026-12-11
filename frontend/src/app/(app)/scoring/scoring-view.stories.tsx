import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  abstainScoreFixture,
  ambiguousScoreFixture,
  candidateListFixture,
  candidateScoreFixture,
  fullScoringMetricsFixture,
  fullScoringStatusFixture,
  scoringMetaFixture,
  scoringMetricsFixture,
  scoringStatusFixture,
} from "./scoring-fixtures";
import { ScoringView } from "./scoring-view";

const firstCandidate = candidateListFixture.items[0];

const meta = {
  title: "Pages/Fusion scoring",
  component: ScoringView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    status: scoringStatusFixture,
    metrics: scoringMetricsFixture,
    metricsPending: false,
    onRetryMetrics: () => undefined,
    split: "random",
    onSplitChange: () => undefined,
    variant: "reproduction",
    onVariantChange: () => undefined,
    mode: "candidate",
    onModeChange: () => undefined,
    candidateId: firstCandidate.candidate_id,
    onCandidateChange: () => undefined,
    candidates: candidateListFixture,
    candidatesPending: false,
    onRetryCandidates: () => undefined,
    selectedCandidate: firstCandidate,
    smiles: "",
    sequence: "",
    onSmilesChange: () => undefined,
    onSequenceChange: () => undefined,
    onScore: () => undefined,
    isScoring: false,
    liveEnabled: true,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ScoringView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const CandidateResult: Story = {
  args: {
    result: {
      key: "story-candidate",
      envelope: {
        data: candidateScoreFixture,
        meta: scoringMetaFixture,
      },
    },
  },
};

export const BothClasses: Story = {
  args: {
    mode: "custom",
    smiles: "CCO",
    sequence: "MKTIIALSYIFCLVFADYKDDDDK",
    result: {
      key: "story-both",
      envelope: {
        data: ambiguousScoreFixture,
        meta: scoringMetaFixture,
      },
    },
  },
};

export const Abstain: Story = {
  args: {
    mode: "custom",
    smiles: "CCO",
    sequence: "MKTIIALSYIFCLVFADYKDDDDK",
    result: {
      key: "story-abstain",
      envelope: {
        data: abstainScoreFixture,
        meta: scoringMetaFixture,
      },
    },
  },
};

export const ScoringInFlight: Story = {
  args: {
    isScoring: true,
  },
};

export const FullDataset: Story = {
  args: {
    variant: "full",
    status: fullScoringStatusFixture,
    metrics: fullScoringMetricsFixture,
  },
};

export const PublicPrecomputed: Story = {
  args: {
    liveEnabled: false,
  },
};

export const MetricsUnavailable: Story = {
  args: {
    metrics: undefined,
    metricsError: new Error("Fusion metrics are unavailable for this split."),
  },
};

export const CandidatesUnavailable: Story = {
  args: {
    candidates: undefined,
    selectedCandidate: undefined,
    candidateId: undefined,
    candidatesError: new Error("The candidate artifact is unavailable."),
  },
};

export const Unavailable: Story = {
  args: {
    status: {
      ...scoringStatusFixture,
      available: false,
      missing: ["fusion_v1_reproduction.joblib", "calibration.json"],
    },
  },
};
