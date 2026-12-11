/** Rack > location > bin. A null level is not set. */
export interface Placement {
  rack: string | null;
  location: string | null;
  bin: string | null;
}

/** "R1 › A › 01", or null when the thing has no place yet. */
export function formatPlacement({ rack, location, bin }: Placement): string | null {
  return [rack, location, bin].filter(Boolean).join(" › ") || null;
}
