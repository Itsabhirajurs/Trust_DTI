import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  diseaseDetailFixture,
  diseaseMetaFixture,
  diseaseSearchFixture,
} from "./disease-fixtures";
import { DiseaseView } from "./disease-view";

const meta = {
  title: "Pages/Disease explorer",
  component: DiseaseView,
  parameters: {
    layout: "fullscreen",
  },
  args: {
    search: diseaseSearchFixture,
    detail: diseaseDetailFixture,
    meta: diseaseMetaFixture,
    query: "bilateral breast cancer",
    selectedId: "EFO_0022984",
    proteinLimit: 6,
    compoundLimit: 3,
    onQueryChange: () => undefined,
    onSearch: () => undefined,
    onSelectDisease: () => undefined,
    onRetrySearch: () => undefined,
    onProteinLimitChange: () => undefined,
    onCompoundLimitChange: () => undefined,
  },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1440px] p-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DiseaseView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Loaded: Story = {};

export const NoCuratedProteins: Story = {
  args: {
    detail: {
      ...diseaseDetailFixture,
      curated_proteins: 0,
      association_rows: 0,
      max_association_score: null,
      total_evidence_count: 0,
      associations: [],
      association_total: 0,
      proteins: [],
    },
  },
};

export const NoCoverageAudit: Story = {
  args: {
    detail: {
      ...diseaseDetailFixture,
      coverage: null,
    },
  },
};
