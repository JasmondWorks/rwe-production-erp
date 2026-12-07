import type { Meta, StoryObj } from "@storybook/react";

import { Input } from "./input";

/**
 * One story per `type` branch — that is how a regression in the select or
 * radio branch gets caught.
 */
const meta = {
  title: "UI/Input",
  component: Input,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
  argTypes: { disabled: { control: "boolean" } },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Text: Story = { args: { label: "SKU", placeholder: "RES-10K-0603" } };
export const Email: Story = { args: { label: "Email address", type: "email" } };
export const Password: Story = { args: { label: "Password", type: "password" } };
export const Number: Story = { args: { label: "Quantity", type: "number", defaultValue: 12500 } };
export const DateInput: Story = { args: { label: "Received at", type: "date" } };
export const Textarea: Story = { args: { label: "Note", type: "textarea" } };
export const SelectInput: Story = {
  args: {
    label: "Reason",
    type: "select",
    value: "COUNT_CORRECTION",
    options: [
      { label: "Count correction", value: "COUNT_CORRECTION" },
      { label: "Damaged", value: "DAMAGED" },
      { label: "Lost", value: "LOST" },
    ],
  },
};
export const Radio: Story = {
  args: {
    label: "Direction",
    type: "radio",
    options: [
      { label: "Increase", value: "INCREASE", description: "Creates a new lot" },
      { label: "Decrease", value: "DECREASE", description: "Consumes oldest lots first" },
    ],
  },
};
export const CheckboxInput: Story = {
  args: { label: "Only show low stock", type: "checkbox" },
};
export const Invalid: Story = {
  args: { label: "Quantity", type: "number", "aria-invalid": true },
};
export const Disabled: Story = { args: { label: "Locked", disabled: true, value: "Fixed" } };
