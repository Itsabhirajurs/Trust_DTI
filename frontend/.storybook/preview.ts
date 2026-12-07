import type { Preview } from "@storybook/nextjs-vite";

import "../src/app/globals.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
      expanded: true,
    },
    layout: "padded",
    backgrounds: {
      default: "canvas",
      values: [
        { name: "canvas", value: "#f2f6fa" },
        { name: "surface", value: "#ffffff" },
        { name: "ink", value: "#183153" },
      ],
    },
    a11y: {
      test: "error",
    },
    docs: {
      toc: true,
    },
    options: {
      storySort: {
        order: [
          "Foundations",
          "Components",
          "Domain",
          "Wireframes",
          ["Palette", "Type", "*"],
        ],
      },
    },
  },
};

export default preview;
