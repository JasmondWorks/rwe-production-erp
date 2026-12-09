import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Status variants read tokens, so recolouring the batch lifecycle or the
 * low-stock flag is one edit in globals.css.
 */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-caption font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "border-accent-border bg-accent-tint text-accent",
        secondary: "border-transparent bg-card-fill text-text-2",
        outline: "border-card-line text-text-2",
        destructive: "border-coral-border bg-coral-soft text-coral-text",
        info: "border-info-border bg-info-tint text-info",
        warning: "border-amber-border bg-amber-soft text-amber",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends ComponentProps<"span">,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
