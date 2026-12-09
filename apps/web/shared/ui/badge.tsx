import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Status variants read tokens, so recolouring the batch lifecycle or the
 * low-stock flag is one edit in globals.css.
 */
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[12px] font-medium leading-tight whitespace-nowrap [&>svg]:size-3",
  {
    variants: {
      variant: {
        default: "bg-success-tint text-success",
        accent: "bg-accent-tint text-accent",
        secondary: "bg-card-raised text-text-2",
        outline: "bg-card-fill text-text-2",
        destructive: "bg-coral-soft text-coral-text",
        info: "bg-info-tint text-info",
        warning: "bg-amber-soft text-amber",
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
