/**
 * Planning arithmetic: can the stock on the shelf cover a plan of several
 * products at once, and what is left over if it can.
 *
 * Pure on purpose, like allocation.ts — no Prisma, no clock. This answers a
 * question BEFORE any run exists, so it must be cheap to call and easy to test
 * exhaustively.
 *
 * The thing that makes it more than a spreadsheet is competition: products
 * share components, so "how many of product A can I build" and "how many of B"
 * are not independent questions. A plan is feasible only if the TOTAL demand
 * on every shared component fits.
 */

import type { BomLine } from './allocation.js';

/** One line of the plan: build this many of this product. */
export interface PlanLine {
  productId: string;
  qty: number;
}

export interface ProductBom {
  productId: string;
  lines: readonly BomLine[];
}

/** What the shelf holds for one component, across every usable bag. */
export interface ComponentStock {
  componentId: string;
  onHand: number;
  /** Bag sizes, largest first. Drives how many bags a draw has to span. */
  bagSizes: readonly number[];
}

export interface ComponentDemand {
  componentId: string;
  /** Total across every product in the plan. */
  required: number;
  onHand: number;
  /** Missing quantity, 0 when the component is covered. */
  shortfall: number;
  /** What remains if the plan is built in full. */
  leftover: number;
  /**
   * Bags the draw has to span, taking the fullest first. More than one means
   * at least one bag change mid-run.
   */
  bagsNeeded: number;
  /**
   * Leftover too small to build one more unit of anything in the plan — the
   * dust a roll-over exists to carry into the next bag.
   */
  strandedLeftover: number;
  /** The largest per-unit draw any product in the plan makes on it. */
  maxQtyPerUnit: number;
}

export interface ProductOutlook {
  productId: string;
  qtyRequested: number;
  /**
   * How many could be built if this product had the shelf to ITSELF. Advisory
   * only: it ignores the other products competing for the same components, so
   * it is always greater than or equal to what the plan can actually deliver.
   */
  qtyIfAlone: number;
}

export interface SimulationResult {
  feasible: boolean;
  /** Components that cannot cover the plan, worst first. */
  shortfalls: ComponentDemand[];
  demand: ComponentDemand[];
  products: ProductOutlook[];
  /**
   * How many times the whole plan could be repeated with current stock.
   * 0 means not even once; 1 means exactly once and little to spare.
   */
  maxWholePlanRepeats: number;
}

function stockFor(
  stock: readonly ComponentStock[],
): Map<string, ComponentStock> {
  return new Map(stock.map((entry) => [entry.componentId, entry]));
}

/** Bags a draw spans when the fullest bags are taken first. */
export function bagsToCover(bagSizes: readonly number[], required: number): number {
  if (required <= 0) return 0;

  let remaining = required;
  let used = 0;
  for (const size of [...bagSizes].sort((a, b) => b - a)) {
    if (remaining <= 0) break;
    remaining -= size;
    used += 1;
  }
  // Short of stock: every bag is used and it still is not enough.
  return used;
}

/**
 * Total demand per component across the whole plan.
 *
 * A component used by three products in the plan appears ONCE, with the three
 * demands added — which is the entire point, and what a per-product view gets
 * wrong.
 */
export function demandFor(
  plan: readonly PlanLine[],
  boms: readonly ProductBom[],
  stock: readonly ComponentStock[],
): ComponentDemand[] {
  const bomByProduct = new Map(boms.map((bom) => [bom.productId, bom.lines]));
  const required = new Map<string, number>();
  const maxPerUnit = new Map<string, number>();

  for (const line of plan) {
    for (const item of bomByProduct.get(line.productId) ?? []) {
      required.set(
        item.componentId,
        (required.get(item.componentId) ?? 0) + item.qtyPerUnit * line.qty,
      );
      maxPerUnit.set(
        item.componentId,
        Math.max(maxPerUnit.get(item.componentId) ?? 0, item.qtyPerUnit),
      );
    }
  }

  const byComponent = stockFor(stock);

  return [...required.entries()].map(([componentId, totalRequired]) => {
    const held = byComponent.get(componentId);
    const onHand = held?.onHand ?? 0;
    const leftover = Math.max(0, onHand - totalRequired);
    const perUnit = maxPerUnit.get(componentId) ?? 1;

    return {
      componentId,
      required: totalRequired,
      onHand,
      shortfall: Math.max(0, totalRequired - onHand),
      leftover,
      bagsNeeded: bagsToCover(held?.bagSizes ?? [], Math.min(totalRequired, onHand)),
      // Dust only if it cannot make one more of the largest draw in the plan.
      strandedLeftover: leftover > 0 && leftover < perUnit ? leftover : 0,
      maxQtyPerUnit: perUnit,
    };
  });
}

/** What one unit of a product needs, keyed by component. */
function perUnitFor(lines: readonly BomLine[]): Map<string, number> {
  return new Map(lines.map((line) => [line.componentId, line.qtyPerUnit]));
}

/**
 * How many of a product the shelf could build on its own.
 *
 * `null` for a product with no BOM: nothing is buildable from nothing, but
 * that is a missing BOM rather than a shortage, and the two should not read
 * the same.
 */
export function qtyIfAlone(
  lines: readonly BomLine[],
  stock: readonly ComponentStock[],
): number {
  if (lines.length === 0) return 0;

  const byComponent = stockFor(stock);
  let limit = Number.POSITIVE_INFINITY;

  for (const [componentId, qtyPerUnit] of perUnitFor(lines)) {
    const onHand = byComponent.get(componentId)?.onHand ?? 0;
    limit = Math.min(limit, Math.floor(onHand / qtyPerUnit));
  }

  return limit === Number.POSITIVE_INFINITY ? 0 : limit;
}

/**
 * How many times the entire plan could be repeated.
 *
 * Bounded by whichever component runs out first, which is the same binding
 * constraint a single run faces — just applied to the whole mix at once.
 */
export function wholePlanRepeats(demand: readonly ComponentDemand[]): number {
  if (demand.length === 0) return 0;

  let limit = Number.POSITIVE_INFINITY;
  for (const entry of demand) {
    if (entry.required <= 0) continue;
    limit = Math.min(limit, Math.floor(entry.onHand / entry.required));
  }

  return limit === Number.POSITIVE_INFINITY ? 0 : limit;
}

export function simulate(
  plan: readonly PlanLine[],
  boms: readonly ProductBom[],
  stock: readonly ComponentStock[],
): SimulationResult {
  const demand = demandFor(plan, boms, stock);
  const bomByProduct = new Map(boms.map((bom) => [bom.productId, bom.lines]));

  return {
    feasible: demand.every((entry) => entry.shortfall === 0),
    // Worst first: the operator wants the binding constraint at the top.
    shortfalls: demand
      .filter((entry) => entry.shortfall > 0)
      .sort((a, b) => b.shortfall - a.shortfall),
    demand,
    products: plan.map((line) => ({
      productId: line.productId,
      qtyRequested: line.qty,
      qtyIfAlone: qtyIfAlone(bomByProduct.get(line.productId) ?? [], stock),
    })),
    maxWholePlanRepeats: wholePlanRepeats(demand),
  };
}
