import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Alert } from "./alert";

const meta = {
  title: "Components/Alert",
  component: Alert,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  args: {
    tone: "info",
    title: "Information",
    children: "A neutral explanation or a next step.",
  },
  argTypes: {
    tone: {
      control: "select",
      options: ["info", "success", "warning", "danger", "neutral"],
    },
  },
} satisfies Meta<typeof Alert>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Information: Story = {};

export const Success: Story = {
  args: {
    tone: "success",
    title: "Loaded",
    children: "The local service responded. Data is current.",
  },
};

export const Warning: Story = {
  args: {
    tone: "warning",
    title: "Pilot evidence",
    children: "One run per split. Not a final report result.",
  },
};

export const Danger: Story = {
  args: {
    tone: "danger",
    title: "Service unavailable",
    children: "The local API did not respond. Retry after starting the service.",
  },
};

export const AllTones: Story = {
  render: () => (
    <div className="w-[540px] space-y-2">
      <Alert tone="info" title="Information">
        A neutral explanation or a next step.
      </Alert>
      <Alert tone="success" title="Loaded">
        The local service responded. Data is current.
      </Alert>
      <Alert tone="warning" title="Pilot evidence">
        One run per split. Not a final report result.
      </Alert>
      <Alert tone="danger" title="Service unavailable">
        The local API did not respond. Retry after starting the service.
      </Alert>
    </div>
  ),
};
