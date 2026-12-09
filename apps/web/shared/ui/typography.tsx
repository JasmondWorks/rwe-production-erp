import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

/**
 * Typography components instead of raw h1/p. A raw <h1> or <p> in a feature
 * means the next type-scale change misses it. Raw div/span/section for layout
 * is fine and expected.
 */

export function H1({ className, ...props }: ComponentProps<"h1">) {
  return <h1 className={cn("text-h2 font-semibold text-text-1", className)} {...props} />;
}

export function H2({ className, ...props }: ComponentProps<"h2">) {
  return <h2 className={cn("text-h3 font-semibold text-text-1", className)} {...props} />;
}

export function H3({ className, ...props }: ComponentProps<"h3">) {
  return (
    <h3
      className={cn("text-card-title font-semibold text-text-1", className)}
      {...props}
    />
  );
}

export function H4({ className, ...props }: ComponentProps<"h4">) {
  return (
    <h4 className={cn("text-body font-semibold text-text-1", className)} {...props} />
  );
}

export function H5({ className, ...props }: ComponentProps<"h5">) {
  return (
    <h5 className={cn("text-body-sm font-semibold text-text-1", className)} {...props} />
  );
}

export function H6({ className, ...props }: ComponentProps<"h6">) {
  return (
    <h6
      className={cn("text-label uppercase text-neutral-700", className)}
      {...props}
    />
  );
}

export function P({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-body-sm font-normal text-text-2", className)} {...props} />;
}

export function Lead({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-lead font-normal text-text-2", className)} {...props} />;
}

export function Muted({ className, ...props }: ComponentProps<"p">) {
  return <p className={cn("text-caption font-normal text-text-3", className)} {...props} />;
}

export function Blockquote({ className, ...props }: ComponentProps<"blockquote">) {
  return (
    <blockquote
      className={cn("border-l-2 border-card-line-strong pl-4 text-body-sm text-text-2 italic", className)}
      {...props}
    />
  );
}
