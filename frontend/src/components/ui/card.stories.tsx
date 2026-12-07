import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "./button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card";

const meta = {
  title: "Components/Card",
  component: Card,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "elevated", "quiet", "interactive", "outline"],
    },
    padding: {
      control: "select",
      options: ["none", "sm", "md", "lg"],
    },
  },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Card className="w-[360px]">
      <CardHeader>
        <CardTitle>Evidence summary</CardTitle>
        <CardDescription>
          Measured, curated, and predicted links stay separate.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-6 text-muted">
          Use cards for one idea. Avoid nesting more than one interactive
          surface inside another.
        </p>
      </CardContent>
      <CardFooter>
        <Button variant="secondary" size="sm">
          Action
        </Button>
      </CardFooter>
    </Card>
  ),
};

export const Interactive: Story = {
  render: () => (
    <Card variant="interactive" className="w-[360px] p-5">
      <CardHeader className="p-0">
        <CardTitle>Open candidate triage</CardTitle>
        <CardDescription>
          Hover lift is 2px and disabled under reduced motion.
        </CardDescription>
      </CardHeader>
    </Card>
  ),
};

export const Quiet: Story = {
  render: () => (
    <Card variant="quiet" className="w-[360px] p-5">
      <CardHeader className="p-0">
        <CardTitle>Nested detail</CardTitle>
        <CardDescription>
          Use a quiet surface inside a primary card.
        </CardDescription>
      </CardHeader>
    </Card>
  ),
};
