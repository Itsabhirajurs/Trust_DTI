import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { HelpCenter } from "./help-center";

const meta = {
  title: "Components/Help center",
  component: HelpCenter,
  parameters: {
    layout: "centered",
  },
  args: {
    defaultOpen: false,
  },
} satisfies Meta<typeof HelpCenter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};

export const OpenGuide: Story = {
  args: {
    defaultOpen: true,
  },
};
