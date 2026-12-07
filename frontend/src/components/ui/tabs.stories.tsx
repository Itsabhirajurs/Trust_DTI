import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

const meta = {
  title: "Components/Tabs",
  component: Tabs,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Tabs defaultValue="overview" className="w-[480px]">
      <TabsList>
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="evidence">Evidence</TabsTrigger>
        <TabsTrigger value="provenance">Provenance</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">
        <div className="rounded-md border border-border bg-white p-4 text-sm leading-6 text-muted">
          Overview content. Tabs are keyboard accessible and move focus with the
          arrow keys.
        </div>
      </TabsContent>
      <TabsContent value="evidence">
        <div className="rounded-md border border-border bg-white p-4 text-sm leading-6 text-muted">
          Evidence content. Measured, curated, and predicted stay separate.
        </div>
      </TabsContent>
      <TabsContent value="provenance">
        <div className="rounded-md border border-border bg-white p-4 text-sm leading-6 text-muted">
          Provenance content. Source, split, and run identifiers.
        </div>
      </TabsContent>
    </Tabs>
  ),
};
