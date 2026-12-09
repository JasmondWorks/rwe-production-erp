import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Brand-level primitive. Edit colour, radius, height and focus ring HERE —
 * never fork it to ButtonV2.
 */
const buttonVariants = cva(
  cn(
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-lg",
    "text-body-sm font-medium transition-[background-color,border-color,color,opacity,transform] active:translate-y-px",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4",
  ),
  {
    variants: {
      variant: {
        default: "bg-accent font-semibold text-primary-foreground hover:opacity-90",
        secondary:
          "border border-card-line bg-card-raised text-text-1 hover:border-card-line-strong hover:bg-card-hover",
        outline:
          "border border-card-line-strong bg-surface/60 text-text-1 hover:bg-card-hover",
        ghost: "text-text-2 hover:bg-card-hover hover:text-text-1",
        destructive: "bg-coral font-semibold text-destructive-foreground hover:opacity-90",
        link: "text-accent underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-9 gap-1.5 px-3 text-[13px]",
        default: "h-10 px-4",
        lg: "h-11 px-5 text-body",
        icon: "size-10",
        "icon-sm": "size-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends ComponentProps<"button">,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  isLoading?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  isLoading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  if (asChild) {
    /**
     * Slot requires EXACTLY ONE element child, so the spinner slot cannot be
     * rendered alongside it — `[null, <Link/>]` throws "Slot failed to slot
     * onto its children". asChild is for wrapping a link, which has no pending
     * state anyway, so isLoading is not supported on this path.
     */
    return (
      <Slot
        data-slot="button"
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {children}
      </Slot>
    );
  }

  return (
    <button
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled ?? isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading ? <Loader2 className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export { buttonVariants };
