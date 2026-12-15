import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

const cardVariants = cva("flex flex-col gap-4 rounded-xl p-5", {
  variants: {
    variant: {
      default: "bg-card-fill",
      outline: "border border-card-line bg-card-fill",
      surface: "border border-card-line bg-surface",
      primary: "border border-accent-border bg-accent-tint",
      ghost: "bg-transparent",
    },
  },
  defaultVariants: { variant: "default" },
});

export interface CardProps
  extends ComponentProps<"div">,
    VariantProps<typeof cardVariants> {}

/** Standardized card primitive — prefer variants over ad-hoc border/fill overrides. */
export function Card({ className, variant, ...props }: CardProps) {
  return (
    <div
      data-slot="card"
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}

export { cardVariants };

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-1", className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex flex-col gap-2", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("flex items-center gap-2", className)} {...props} />;
}
