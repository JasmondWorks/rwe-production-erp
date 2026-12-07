import type { Meta, StoryObj } from "@storybook/react";

import { InputGroup } from "./input-group";

const meta = {
  title: "UI/InputGroup",
  component: InputGroup,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
} satisfies Meta<typeof InputGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: { label: "Email address", type: "email", placeholder: "you@company.com" },
};
export const WithHelpText: Story = {
  args: { label: "SKU", helpText: "2 to 40 letters, digits, dot, dash or underscore" },
};
export const WithError: Story = {
  args: { label: "SKU", error: "That SKU is already in use", helpText: "Suppressed while erroring" },
};
export const PasswordRules: Story = {
  args: { label: "Password", type: "password", isPasswordValidationEnabled: true },
};
export const ConfirmPassword: Story = {
  args: {
    label: "Confirm password",
    type: "password",
    isPasswordValidationEnabled: true,
    matchValue: "Secret123!",
  },
};
export const ChildrenEscapeHatch: Story = {
  args: {
    label: "Customer",
    error: "Pick a customer",
    children: (
      <div className="rounded-md border border-card-line bg-card-fill px-3 py-2 text-body-sm text-text-2">
        Any bespoke control renders here
      </div>
    ),
  },
};
