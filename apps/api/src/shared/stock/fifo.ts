/**
 * FIFO allocation and shortage detection.
 *
 * Deliberately pure: no Prisma, no transaction, no clock. The hardest part of
 * batch completion is getting this arithmetic right, and pure functions let it
 * be unit-tested exhaustively without a database.
 */

export interface Requirement {
  componentId: string;
  required: number;
}

/** An open lot, oldest first. Ordering is the caller's responsibility. */
export interface OpenLot {
  id: string;
  componentId: string;
  qtyRemaining: number;
}

export interface Shortage {
  componentId: string;
  required: number;
  available: number;
  missing: number;
}

export interface Allocation {
  lotId: string;
  componentId: string;
  qty: number;
}

export function availableByComponent(lots: readonly OpenLot[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const lot of lots) {
    totals.set(lot.componentId, (totals.get(lot.componentId) ?? 0) + lot.qtyRemaining);
  }
  return totals;
}

/**
 * Every requirement that cannot be met in full. Returned for all components at
 * once, not just the first — an operator fixing a shortage needs the whole
 * list, not one component at a time (AC-07).
 */
export function findShortages(
  requirements: readonly Requirement[],
  lots: readonly OpenLot[],
): Shortage[] {
  const available = availableByComponent(lots);

  return requirements.flatMap((requirement) => {
    const have = available.get(requirement.componentId) ?? 0;
    if (have >= requirement.required) return [];
    return [
      {
        componentId: requirement.componentId,
        required: requirement.required,
        available: have,
        missing: requirement.required - have,
      },
    ];
  });
}

/**
 * Draws each requirement from the oldest lots first.
 *
 * Assumes `lots` is already ordered oldest-first per component and that
 * findShortages returned empty — callers must check shortages first, because
 * this throws rather than silently under-allocating.
 */
export function allocateFifo(
  requirements: readonly Requirement[],
  lots: readonly OpenLot[],
): Allocation[] {
  const byComponent = new Map<string, OpenLot[]>();
  for (const lot of lots) {
    const bucket = byComponent.get(lot.componentId);
    if (bucket) bucket.push(lot);
    else byComponent.set(lot.componentId, [lot]);
  }

  const plan: Allocation[] = [];

  for (const requirement of requirements) {
    let outstanding = requirement.required;
    if (outstanding <= 0) continue;

    for (const lot of byComponent.get(requirement.componentId) ?? []) {
      if (outstanding === 0) break;
      if (lot.qtyRemaining <= 0) continue;

      const take = Math.min(lot.qtyRemaining, outstanding);
      plan.push({ lotId: lot.id, componentId: lot.componentId, qty: take });
      outstanding -= take;
    }

    if (outstanding > 0) {
      // Reaching here means the caller skipped the shortage check.
      throw new Error(
        `Cannot allocate ${requirement.required} of component ${requirement.componentId}: ` +
          `${outstanding} short. Check findShortages() before allocating.`,
      );
    }
  }

  return plan;
}

/** Component requirements for a batch, from its own BOM snapshot. */
export function requirementsForUnits(
  bom: readonly { componentId: string; qtyPerUnit: number }[],
  units: number,
): Requirement[] {
  return bom.map((item) => ({
    componentId: item.componentId,
    required: item.qtyPerUnit * units,
  }));
}
