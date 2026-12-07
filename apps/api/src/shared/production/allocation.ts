/**
 * Production allocation.
 *
 * There is no FIFO here, deliberately. The operator names the exact component
 * batch to draw from for each component, so provenance is RECORDED rather than
 * inferred from allocation order. That is the whole point of the model: a
 * recall query reads a row, it does not replay an algorithm.
 *
 * Pure on purpose — no Prisma, no transaction, no clock. The arithmetic that
 * decides how many units a set of bags can still produce is the part most worth
 * testing exhaustively, and it should be testable without a database.
 */

/** One line of a production run's own BOM snapshot. */
export interface BomLine {
  componentId: string;
  qtyPerUnit: number;
}

/** The bag currently selected to feed one component. */
export interface ActiveSource {
  componentId: string;
  componentBatchId: string;
  qtyRemaining: number;
}

export interface Requirement {
  componentId: string;
  qtyPerUnit: number;
  required: number;
}

export interface Shortfall extends Requirement {
  componentBatchId: string | null;
  available: number;
  missing: number;
}

export interface Draw {
  componentId: string;
  componentBatchId: string;
  qty: number;
}

/** Components a run needs but has no active bag selected for. */
export function missingSources(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
): string[] {
  const selected = new Set(sources.map((source) => source.componentId));
  return bom
    .filter((line) => !selected.has(line.componentId))
    .map((line) => line.componentId);
}

export function requirementsFor(bom: readonly BomLine[], units: number): Requirement[] {
  return bom.map((line) => ({
    componentId: line.componentId,
    qtyPerUnit: line.qtyPerUnit,
    required: line.qtyPerUnit * units,
  }));
}

/**
 * How many more units the CURRENTLY SELECTED bags can produce.
 *
 * The binding constraint is whichever bag runs out first — this is the number
 * the operator needs on screen, and the one that tells them a swap is coming.
 *
 * Returns 0 when any required component has no bag selected, and `null` for an
 * empty BOM (nothing is buildable from nothing, but it is not a shortage
 * either — a product with no BOM cannot start a run at all).
 */
export function maxUnitsFor(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
): number | null {
  if (bom.length === 0) return null;

  const byComponent = new Map(sources.map((source) => [source.componentId, source]));

  let limit = Number.POSITIVE_INFINITY;
  for (const line of bom) {
    const source = byComponent.get(line.componentId);
    if (!source) return 0;
    limit = Math.min(limit, Math.floor(source.qtyRemaining / line.qtyPerUnit));
  }

  return limit === Number.POSITIVE_INFINITY ? 0 : limit;
}

/**
 * Every component whose selected bag cannot cover `units`.
 *
 * All of them, not just the first: an operator closing out a sub-batch needs
 * the whole picture, and the UI renders the list.
 */
export function shortfallsFor(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
  units: number,
): Shortfall[] {
  const byComponent = new Map(sources.map((source) => [source.componentId, source]));

  return requirementsFor(bom, units).flatMap((requirement) => {
    const source = byComponent.get(requirement.componentId);
    const available = source?.qtyRemaining ?? 0;
    if (available >= requirement.required) return [];

    return [
      {
        ...requirement,
        componentBatchId: source?.componentBatchId ?? null,
        available,
        missing: requirement.required - available,
      },
    ];
  });
}

/**
 * What to draw from which bag to produce `units`.
 *
 * One draw per component — a sub-batch never spans two bags for the same
 * component, which is exactly why a bag swap forces a sub-batch close-out.
 *
 * Throws rather than under-drawing if the caller skipped the shortfall check.
 */
export function drawsFor(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
  units: number,
): Draw[] {
  const shortfalls = shortfallsFor(bom, sources, units);
  if (shortfalls.length > 0) {
    throw new Error(
      `Cannot draw for ${units} unit(s): ${shortfalls.length} component(s) short. ` +
        'Check shortfallsFor() before drawing.',
    );
  }

  const byComponent = new Map(sources.map((source) => [source.componentId, source]));

  return requirementsFor(bom, units).map((requirement) => {
    // Guaranteed present: shortfallsFor would have reported a missing source.
    const source = byComponent.get(requirement.componentId)!;
    return {
      componentId: requirement.componentId,
      componentBatchId: source.componentBatchId,
      qty: requirement.required,
    };
  });
}

/** Bags left with nothing after a draw — these are the ones needing a swap. */
export function exhaustedAfter(
  sources: readonly ActiveSource[],
  draws: readonly Draw[],
): ActiveSource[] {
  const drawn = new Map(draws.map((draw) => [draw.componentBatchId, draw.qty]));
  return sources.filter(
    (source) => source.qtyRemaining - (drawn.get(source.componentBatchId) ?? 0) === 0,
  );
}

/** Sub-batch code suffix: 1 -> A, 2 -> B, 27 -> AA. */
export function sequenceSuffix(sequence: number): string {
  if (sequence < 1) throw new Error(`Sub-batch sequence must be >= 1, got ${sequence}`);

  let remaining = sequence;
  let suffix = '';
  while (remaining > 0) {
    const index = (remaining - 1) % 26;
    suffix = String.fromCharCode(65 + index) + suffix;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return suffix;
}
