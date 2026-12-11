import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import {
  FieldError,
  FieldHint,
  Input,
  Label,
  Textarea,
} from "./input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";

const meta = {
  title: "Components/Form controls",
  component: Input,
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
  },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    placeholder: "Search a compound",
    className: "w-[320px]",
  },
};

export const WithLabelAndHint: Story = {
  render: () => (
    <div className="w-[320px] space-y-1.5">
      <Label htmlFor="compound">Compound</Label>
      <Input id="compound" placeholder="Search a compound" />
      <FieldHint>Use the name or identifier from the local release.</FieldHint>
    </div>
  ),
};

export const Invalid: Story = {
  render: () => (
    <div className="w-[320px] space-y-1.5">
      <Label htmlFor="disease">Disease</Label>
      <Input id="disease" defaultValue="Ambiguous entry" aria-invalid />
      <FieldError>Choose one disease from the list to continue.</FieldError>
    </div>
  ),
};

export const Disabled: Story = {
  render: () => (
    <div className="w-[320px] space-y-1.5">
      <Label htmlFor="disabled">Disease</Label>
      <Input id="disabled" value="Connected in M3" disabled readOnly />
      <FieldHint>Disabled controls explain why they are unavailable.</FieldHint>
    </div>
  ),
};

export const TextareaField: Story = {
  render: () => (
    <div className="w-[320px] space-y-1.5">
      <Label htmlFor="notes">Review note</Label>
      <Textarea id="notes" placeholder="Optional note for a human reviewer" />
      <FieldHint>Notes stay local in this preview.</FieldHint>
    </div>
  ),
};

export const SelectField: Story = {
  render: () => (
    <div className="w-[320px] space-y-1.5">
      <Label htmlFor="evidence">Evidence type</Label>
      <Select defaultValue="all">
        <SelectTrigger id="evidence">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All evidence</SelectItem>
          <SelectItem value="measured">Measured</SelectItem>
          <SelectItem value="curated">Curated</SelectItem>
          <SelectItem value="predicted">Predicted</SelectItem>
        </SelectContent>
      </Select>
      <FieldHint>Filtering never changes the underlying evidence.</FieldHint>
    </div>
  ),
};
