"use client";

import { Toaster as Sonner, toast, type ToasterProps } from "sonner";

/** Styled through tokens so success and error match the rest of the product. */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            "group toast !rounded-md !border !border-card-line !bg-surface !text-text-1 !shadow-none",
          description: "!text-text-3",
          actionButton: "!bg-accent !text-primary-foreground",
          cancelButton: "!bg-card-fill !text-text-1",
          error: "!border-coral-border !bg-coral-soft !text-coral-text",
          success: "!border-accent-border !bg-accent-tint !text-accent",
          warning: "!border-amber-border !bg-amber-soft !text-amber",
        },
      }}
      {...props}
    />
  );
}

/** One toast channel. `useToast` exists for parity with the house API. */
export function useToast() {
  return { toast };
}

export { toast };
