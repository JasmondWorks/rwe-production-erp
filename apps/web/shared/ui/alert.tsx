import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

const alertVariants = cva(
  cn(
    "relative grid w-full grid-cols-[0_1fr] items-start gap-y-1 rounded-xl border-l-[3px] px-4 py-3.5 text-body-sm",
    "has-[>svg]:grid-cols-[calc(var(--spacing)*4)_1fr] has-[>svg]:gap-x-3",
    "[&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current",
  ),
  {
    variants: {
      variant: {
        default: "border-l-card-line-strong bg-card-fill text-text-2",
        destructive: "border-l-coral bg-coral-soft text-coral-text",
        success: "border-l-success bg-success-tint text-success",
        warning: "border-l-amber bg-amber-soft text-amber",
        info: "border-l-info bg-info-tint text-info",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface AlertProps
  extends ComponentProps<"div">,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return (
    <div
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}

export function AlertTitle({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("col-start-2 font-medium text-text-1", className)} {...props} />;
}

export function AlertDescription({ className, ...props }: ComponentProps<"div">) {
  return (
    <div className={cn("col-start-2 grid gap-1 opacity-90 [&_p]:leading-relaxed", className)} {...props} />
  );
}
