import { cn } from "@/shared/lib/utils";

/**
 * Geometric PCB trace emblem: three solder pads joined by an etched 45-degree
 * trace — echoes bag intake → production assembly → shipment traceability.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn("size-7 shrink-0", className)}
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="7"
        className="fill-accent-tint stroke-accent-border"
        strokeWidth="1.25"
      />
      <path
        d="M8.5 19.5V14.5L13.5 9.5H19.5"
        className="stroke-accent"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 19.5H14.5"
        className="stroke-info"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <circle cx="8.5" cy="19.5" r="2.1" className="fill-accent" />
      <circle cx="19.5" cy="9.5" r="2.1" className="fill-success" />
      <circle cx="19.5" cy="19.5" r="1.75" className="fill-info" />
    </svg>
  );
}
