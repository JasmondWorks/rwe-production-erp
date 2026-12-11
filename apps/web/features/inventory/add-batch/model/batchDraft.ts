import { isNestedPlacement } from "@/entities/component-batch";
import type { PlacementValues } from "@/entities/storage";

/** One component batch as typed, before the shipment is saved. */
export interface BatchDraft extends PlacementValues {
  key: number;
  componentId: string;
  /** Raw combobox value — an id or a typed name. See toPartyRef. */
  manufacturer: string;
  lotRef: string;
  note: string;
  /** The quantity in each bag, as typed. */
  bags: string[];
}

export const MAX_BAGS = 200;

export function emptyDraft(key: number): BatchDraft {
  return {
    key,
    componentId: "",
    manufacturer: "",
    lotRef: "",
    note: "",
    rack: "",
    location: "",
    bin: "",
    bags: [""],
  };
}

/** A whole number of 1 or more, or null. */
export function bagQty(text: string): number | null {
  const qty = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return qty >= 1 ? qty : null;
}

export function totalQty(bags: readonly string[]): number {
  return bags.reduce((sum, bag) => sum + (bagQty(bag) ?? 0), 0);
}

/** What stops this draft being added, or null when it is ready. */
export function draftProblem(
  draft: BatchDraft,
  knownComponentIds: readonly string[],
): string | null {
  // The combobox also passes typed text through, so an id has to be checked.
  if (!knownComponentIds.includes(draft.componentId)) {
    return "Pick the component from the list.";
  }
  if (!draft.manufacturer.trim()) return "Say who made it — pick one or type a new name.";

  const bad = draft.bags.findIndex((bag) => bagQty(bag) === null);
  if (bad >= 0) return `Bag ${bad + 1} needs a whole number, 1 or more.`;

  const placement = {
    rack: draft.rack.trim(),
    location: draft.location.trim(),
    bin: draft.bin.trim(),
  };
  if (!isNestedPlacement(placement)) {
    return "A bin needs its location, and a location needs its rack.";
  }
  return null;
}
