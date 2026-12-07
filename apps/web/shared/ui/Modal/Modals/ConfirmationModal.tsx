"use client";

import type { ReactNode } from "react";

import Modal from "../../modal";
import { P } from "../../typography";

export interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** Extra context — a shortage list, a summary of what will be deducted. */
  children?: ReactNode;
  confirmText?: string;
  cancelText?: string;
  isDestructive?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
}

/**
 * THE "are you sure?" component. A second one is a duplicate, not a feature.
 *
 * Used for the explicit confirm step before completing a batch, creating a
 * shipment or decreasing stock (FFR-17).
 */
export function ConfirmationModal({
  isOpen,
  onClose,
  title,
  description,
  children,
  confirmText = "Confirm",
  cancelText = "Cancel",
  isDestructive = false,
  isPending = false,
  onConfirm,
}: ConfirmationModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      cancelText={cancelText}
      confirmText={isPending ? "Working…" : confirmText}
      onConfirm={onConfirm}
      isConfirmDisabled={isPending}
      confirmClassName={isDestructive ? "bg-coral text-destructive-foreground hover:opacity-90" : undefined}
    >
      {description ? <P>{description}</P> : null}
      {children}
    </Modal>
  );
}
