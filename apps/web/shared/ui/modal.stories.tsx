import type { Meta, StoryObj } from "@storybook/react";

import Modal from "./modal";
import { P } from "./typography";

const meta = {
  title: "UI/Modal",
  component: Modal,
  parameters: { layout: "centered" },
  tags: ["autodocs"],
} satisfies Meta<typeof Modal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    isOpen: true,
    onClose: () => undefined,
    title: "Add a user",
    subtitle: "Access is invite-only. A temporary password is issued once.",
    cancelText: "Cancel",
    confirmText: "Create user",
    onConfirm: () => undefined,
    children: <P>Form fields go here.</P>,
  },
};

export const NoFooter: Story = {
  args: {
    isOpen: true,
    onClose: () => undefined,
    title: "Custom actions",
    children: <P>Omit both text props and render your own buttons in children.</P>,
  },
};

export const Wide: Story = {
  args: {
    isOpen: true,
    onClose: () => undefined,
    title: "Pair a device",
    className: "sm:max-w-[1050px] rounded-3xl",
    children: <P>A className carrying max-w suppresses the sm:max-w-md default.</P>,
  },
};
