import { cn } from "@/shared/lib/utils";

/**
 * A bag's printed code. Monospaced and boxed because this exact string is on a
 * physical label, and an operator reads the two side by side.
 */
export function BatchCodeTag({ code, className }: { code: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border border-card-line bg-card-fill",
        "px-2 py-0.5 font-mono text-caption text-text-1",
        className,
      )}
    >
      {code}
    </span>
  );
}
