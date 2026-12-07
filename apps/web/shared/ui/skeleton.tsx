import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/utils";

export function Skeleton({ className, ...props }: ComponentProps<"div">) {
  return (
    <div aria-hidden className={cn("animate-pulse rounded-md bg-card-fill", className)} {...props} />
  );
}
