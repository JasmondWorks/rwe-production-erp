import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge has to be told our type scale, or it silently eats colours.
 *
 * `text-*` is ambiguous: `text-body` is a FONT SIZE and `text-primary-foreground`
 * is a COLOUR. tailwind-merge resolves that by name, and it has never heard of
 * `body` or `card-title`, so it filed them as colours and treated the later one
 * as overriding the earlier. `<Button size="lg">` — base `text-body-sm` plus
 * variant `text-primary-foreground` plus size `text-body` — shipped with NO
 * foreground class at all, rendering white on bright green at 1.9:1.
 *
 * Listing the scale here is what makes a size and a colour distinguishable.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "display",
            "h2",
            "h3",
            "card-title",
            "lead",
            "body",
            "body-sm",
            "caption",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Quantities use thousands separators and tabular figures (FFR-19). */
export function formatQty(value: number): string {
  return value.toLocaleString();
}

/** Dates render in the user's local timezone (FFR-19). */
export function formatDate(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatDateTime(value: string | Date): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Validates a redirect target before use, or ?next=https://evil.example turns
 * the login page into an open redirect on our own domain.
 */
export function toSafeRedirect(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  return raw.startsWith("/") && !raw.startsWith("//") ? raw : fallback;
}
