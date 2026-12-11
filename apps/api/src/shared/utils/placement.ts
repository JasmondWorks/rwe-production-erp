/** A place by name, as sent: rack > location > bin. A blank means "unset". */
export interface PlacementInput {
  rack?: string | undefined;
  location?: string | undefined;
  bin?: string | undefined;
}

/** Whether a PATCH says anything about placement at all. */
export function mentionsPlacement(input: PlacementInput): boolean {
  return input.rack !== undefined || input.location !== undefined || input.bin !== undefined;
}
