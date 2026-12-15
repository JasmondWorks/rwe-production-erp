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
  /**
   * The bag a draw continues into once this one is empty.
   *
   * Set only for a roll-over bridge, which holds exactly one unit's worth and
   * names the bag that topped it up. It is what lets ONE sub-batch span the
   * bag change: the bridge is drained first, the rest comes from the
   * replacement, and both are recorded with their own quantities. Without it
   * the bridge would have to be closed out on its own, forcing a one-unit
   * block into a shop that logs in groups.
   */
  spillTo?: { componentBatchId: string; qtyRemaining: number };
}

/** Everything a source can supply, bridge plus the bag queued behind it. */
export function capacityOf(source: ActiveSource): number {
  return source.qtyRemaining + (source.spillTo?.qtyRemaining ?? 0);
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
    limit = Math.min(limit, Math.floor(capacityOf(source) / line.qtyPerUnit));
  }

  return limit === Number.POSITIVE_INFINITY ? 0 : limit;
}

/**
 * Bags that cannot feed one more unit after a draw — the ones needing a swap.
 *
 * "Spent" is NOT the same as "empty". A bag holding 2 of a part the BOM takes
 * 6 of per unit can produce nothing, yet it is not at zero. Treating only zero
 * as exhausted strands the run: `maxUnitsFor` returns 0 so no sub-batch can be
 * closed, while the bag still counts as active so no swap is offered either.
 *
 * The leftovers are not written off — `qtyRemaining` keeps them, and they stay
 * on the shelf for a product that draws fewer per unit.
 */
export function exhaustedAfter(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
  draws: readonly Draw[],
): ActiveSource[] {
  const drawn = new Map(draws.map((draw) => [draw.componentBatchId, draw.qty]));
  const perUnit = new Map(bom.map((line) => [line.componentId, line.qtyPerUnit]));

  return sources.filter((source) => {
    const left = source.qtyRemaining - (drawn.get(source.componentBatchId) ?? 0);
    return left < (perUnit.get(source.componentId) ?? 1);
  });
}

/** Bags that cannot feed one more unit right now, with nothing drawn yet. */
export function spentSources(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
): ActiveSource[] {
  return exhaustedAfter(bom, sources, []);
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

/**
 * Damage is recorded per component, never as a scrapped board.
 *
 * A part that was crushed, mis-soldered or dropped leaves the bag exactly as a
 * part that went into a unit does, so it must be drawn down — but it is NOT
 * production use, and folding it into `qtyConsumed` would overstate how much
 * material each unit took. Both numbers are kept, which is why a draw carries
 * `qtyForUnits` and `qtyDamaged` separately and `qty` only as their sum.
 */
export interface DamagedQty {
  componentId: string;
  qty: number;
}

export interface SplitDraw extends Draw {
  /** Went into good + scrap units: qtyPerUnit * units. */
  qtyForUnits: number;
  /** Written off as damaged at this close-out. */
  qtyDamaged: number;
}

function damageMap(damaged: readonly DamagedQty[]): Map<string, number> {
  return new Map(damaged.map((entry) => [entry.componentId, entry.qty]));
}

/**
 * Total required per component for `units` units plus the damage recorded
 * against each — the figure the bag has to cover.
 */
export function requirementsWithDamage(
  bom: readonly BomLine[],
  units: number,
  damaged: readonly DamagedQty[] = [],
): Requirement[] {
  const byComponent = damageMap(damaged);
  return requirementsFor(bom, units).map((requirement) => ({
    ...requirement,
    required: requirement.required + (byComponent.get(requirement.componentId) ?? 0),
  }));
}

/**
 * Every component whose bag cannot cover its units plus its damage.
 *
 * A component with nothing asked of it is never a shortfall, even when it has
 * no bag selected — closing out a damage-only sub-batch must not demand a swap
 * for parts the close-out does not touch.
 */
export function shortfallsFor(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
  units: number,
  damaged: readonly DamagedQty[] = [],
): Shortfall[] {
  const byComponent = new Map(sources.map((source) => [source.componentId, source]));

  return requirementsWithDamage(bom, units, damaged).flatMap((requirement) => {
    if (requirement.required === 0) return [];

    const source = byComponent.get(requirement.componentId);
    const available = source ? capacityOf(source) : 0;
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
 * What to draw from which bag, split into the part that became units and the
 * part that was damaged.
 *
 * Components with nothing to draw are dropped rather than returned as zero
 * draws: they write no movement and no snapshot row, so a damage-only
 * close-out records only the components it actually touched.
 *
 * Throws rather than under-drawing if the caller skipped the shortfall check.
 */
export function drawsFor(
  bom: readonly BomLine[],
  sources: readonly ActiveSource[],
  units: number,
  damaged: readonly DamagedQty[] = [],
): SplitDraw[] {
  const shortfalls = shortfallsFor(bom, sources, units, damaged);
  if (shortfalls.length > 0) {
    throw new Error(
      `Cannot draw for ${units} unit(s) plus damage: ${shortfalls.length} component(s) short. ` +
        'Check shortfallsFor() before drawing.',
    );
  }

  const byComponent = new Map(sources.map((source) => [source.componentId, source]));
  const damageByComponent = damageMap(damaged);

  return bom.flatMap((line) => {
    const qtyForUnits = line.qtyPerUnit * units;
    const qtyDamaged = damageByComponent.get(line.componentId) ?? 0;
    const qty = qtyForUnits + qtyDamaged;
    if (qty === 0) return [];

    // Guaranteed present: shortfallsFor reports a missing source for
    // any component with a non-zero requirement.
    const source = byComponent.get(line.componentId)!;

    // Within capacity of the first bag: one draw, as always.
    if (qty <= source.qtyRemaining || !source.spillTo) {
      return [
        {
          componentId: line.componentId,
          componentBatchId: source.componentBatchId,
          qty,
          qtyForUnits,
          qtyDamaged,
        },
      ];
    }

    // Spanning the bag change: drain the bridge, take the rest from the bag
    // queued behind it. Damage is attributed to the bridge first for the same
    // reason the units are — it is the bag being emptied.
    const fromBridge = source.qtyRemaining;
    const damagedFromBridge = Math.min(qtyDamaged, fromBridge);

    return [
      {
        componentId: line.componentId,
        componentBatchId: source.componentBatchId,
        qty: fromBridge,
        qtyForUnits: fromBridge - damagedFromBridge,
        qtyDamaged: damagedFromBridge,
      },
      {
        componentId: line.componentId,
        componentBatchId: source.spillTo.componentBatchId,
        qty: qty - fromBridge,
        qtyForUnits: qtyForUnits - (fromBridge - damagedFromBridge),
        qtyDamaged: qtyDamaged - damagedFromBridge,
      },
    ];
  });
}
