import { Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils";

export function Loader({ className, label = "Loading" }: { className?: string; label?: string }) {
  return (
    <Loader2
      role="status"
      aria-label={label}
      className={cn("size-5 animate-spin text-text-3", className)}
    />
  );
}

/**
 * The identity gate. AuthProvider renders this while the session is resolving,
 * so a role-selected view cannot flash the wrong screen.
 */
export function PageLoader() {
  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center bg-base">
      <Loader className="size-8" label="Loading session" />
    </div>
  );
}
