"use client";

import * as React from "react";

import { cn } from "@/shared/lib/utils";
import { Button } from "./button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./dialog";
import { H2 } from "./typography";

/**
 * THE modal. Owns the overlay, scroll container, radius, padding, the
 * title/subtitle header and the cancel/confirm footer.
 *
 * Importing dialog.tsx from a feature is a defect — ESLint blocks it. This is
 * the only place that composes it.
 *
 * Default export, deliberately: `import Modal from "@/shared/ui/modal"`.
 */

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  confirmText?: string;
  /** Does NOT auto-close — close in your success path so a failed submit keeps
   *  the modal open with its error visible. */
  onConfirm?: () => void;
  confirmClassName?: string;
  isConfirmDisabled?: boolean;
  cancelText?: string;
  /** Runs AFTER onClose, which makes it the right place for reset(). */
  onCancel?: () => void;
  cancelClassName?: string;
  /** Lands on DialogContent — width, padding, radius. */
  className?: string;
  children: React.ReactNode;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  confirmText,
  onConfirm,
  confirmClassName,
  isConfirmDisabled,
  cancelText,
  onCancel,
  cancelClassName,
  className,
  children,
}: ModalProps) {
  // A className carrying its own max-w suppresses the default, so a wide modal
  // needs no !important and no wrapper div.
  const hasWidthOverride = Boolean(className?.includes("max-w"));
  const showFooter = Boolean(confirmText ?? cancelText);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          "max-h-[calc(100dvh-4rem)] overflow-y-auto rounded-xl border-card-line-strong bg-surface p-6",
          !hasWidthOverride && "sm:max-w-md",
          className,
        )}
      >
        <DialogHeader>
          {title ? (
            <DialogTitle asChild>
              <H2 className="text-card-title font-semibold">{title}</H2>
            </DialogTitle>
          ) : (
            // Radix warns without a title; keep it available to screen readers.
            <DialogTitle className="sr-only">Dialog</DialogTitle>
          )}
          {subtitle ? (
            <p className="text-body-sm text-text-2">{subtitle}</p>
          ) : null}
        </DialogHeader>

        {children}

        {showFooter ? (
          <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {cancelText ? (
              <Button
                type="button"
                variant="outline"
                className={cancelClassName}
                onClick={() => {
                  onClose();
                  onCancel?.();
                }}
              >
                {cancelText}
              </Button>
            ) : null}
            {confirmText ? (
              <Button
                type="button"
                className={confirmClassName}
                disabled={isConfirmDisabled}
                onClick={onConfirm}
              >
                {confirmText}
              </Button>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
