import { cn } from "@/shared/lib/utils";

/**
 * A bag's printed code — the system's spine.
 *
 * This exact string is on a physical label, and an operator reads the two side
 * by side, so it must never wrap: "CB-2026-0047" broken across three lines on
 * a phone is no longer the thing written on the bag. `whitespace-nowrap` and
 * tabular figures keep the glyphs aligned and the string intact at any width.
 */
export function BatchCodeTag({ code, className }: { code: string; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center rounded-md border border-card-line-strong",
        "bg-card-raised px-2 py-1 font-mono text-caption tracking-tight whitespace-nowrap",
        "tabular-nums text-text-1",
        className,
      )}
    >
      {code}
    </span>
  );
}
