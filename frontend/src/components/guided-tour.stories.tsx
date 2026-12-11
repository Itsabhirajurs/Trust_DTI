import { useEffect } from "react";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { GuidedTour } from "./guided-tour";
import {
  TOUR_START_EVENT,
  TOUR_STORAGE_KEY,
  type TourStartDetail,
} from "./guided-tour-state";

function TourPreview() {
  useEffect(() => {
    window.localStorage.setItem(
      TOUR_STORAGE_KEY,
      JSON.stringify({ status: "in_progress", step: 3 }),
    );
    const timer = window.setTimeout(() => {
      window.dispatchEvent(
        new CustomEvent<TourStartDetail>(TOUR_START_EVENT, {
          detail: { resume: true },
        }),
      );
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="relative min-h-screen bg-bg p-6">
      <div className="mx-auto max-w-3xl rounded-lg border border-border bg-surface p-6 text-sm text-muted shadow-sm">
        The guided tour stays in the corner and never blocks the page.
      </div>
      <GuidedTour />
    </div>
  );
}

const meta = {
  title: "Components/Guided tour",
  component: GuidedTour,
  parameters: {
    layout: "fullscreen",
  },
} satisfies Meta<typeof GuidedTour>;

export default meta;
type Story = StoryObj<typeof meta>;

export const MidTour: Story = {
  render: () => <TourPreview />,
};
