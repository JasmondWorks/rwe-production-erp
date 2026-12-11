/** Rack > location > bin, as stored. */
export interface Placement {
  rack: string | null;
  location: string | null;
  bin: string | null;
}

interface PlacementInput {
  rack?: string | undefined;
  location?: string | undefined;
  bin?: string | undefined;
}

/** A blank means "unset", so all three levels are written together. */
export function toPlacement(input: PlacementInput): Placement {
  return {
    rack: input.rack || null,
    location: input.location || null,
    bin: input.bin || null,
  };
}

/** Whether a PATCH says anything about placement at all. */
export function mentionsPlacement(input: PlacementInput): boolean {
  return input.rack !== undefined || input.location !== undefined || input.bin !== undefined;
}
