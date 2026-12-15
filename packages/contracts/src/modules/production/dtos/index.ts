import { z } from 'zod';

import {
  dateRangeQuery,
  dt,
  id,
  nonNegQty,
  optionalText,
  pageQuery,
  qty,
  uniqueBy,
} from '../../../shared/schemas.js';

export const productionStatus = z.enum([
  'DRAFT',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
]);

/** One explicit choice: for this component, draw from THIS bag. */
export const sourceSelection = z
  .object({ componentId: id, componentBatchId: id })
  .strict();

/**
 * Starting a run: pick the product, then pick a bag for every component on its
 * BOM. Partial selection is rejected — a run with an unsourced component
 * cannot produce anything, and allowing it would invite a mid-run surprise.
 */
export const startProductionBody = z
  .object({
    productId: id,
    plannedQty: qty,
    note: optionalText(500),
    sources: z
      .array(sourceSelection)
      .min(1)
      .max(500)
      .refine(
        uniqueBy((source: { componentId: string }) => source.componentId),
        'Select exactly one batch per component',
      ),
  })
  .strict();

/**
 * Closing out a sub-batch. This is the moment a unique ID is minted for every
 * unit in it.
 *
 * Components for good + scrap are consumed, because a scrapped board used its
 * parts too. Only good units get the ID and enter finished stock.
 *
 * Damaged components are drawn from the same bags on top of that, and are kept
 * apart from consumption so per-unit material use stays truthful.
 */
/**
 * Damage is recorded against a named component and a quantity — never as a
 * scrapped board. A dropped reel of 100nF capacitors is 500 capacitors gone,
 * not five boards, and the operator is the only one who can say which part it
 * was.
 */
const damagedComponentSelection = z
  .object({
    componentId: id,
    qty,
  })
  .strict();

export const closeSubBatchBody = z
  .object({
    goodQty: nonNegQty,
    scrapQty: nonNegQty.default(0),
    damagedComponents: z
      .array(damagedComponentSelection)
      .max(500)
      .refine(
        uniqueBy((entry: { componentId: string }) => entry.componentId),
        'One entry per component',
      )
      .optional()
      .default([]),
    note: optionalText(500),
    /**
     * Whether to keep the run open afterwards. A run continues only once the
     * exhausted bags have been swapped, which is why closing is a separate
     * step from swapping.
     */
    endRun: z.boolean().default(false),
  })
  .strict()
  .refine((v) => v.goodQty + v.scrapQty > 0 || v.damagedComponents.length > 0, {
    path: ['goodQty'],
    message: 'Record at least one unit or damaged component',
  });

/**
 * Bridging a bag change without stranding the tail.
 *
 * The bag in force for `componentId` can no longer cover a unit but still
 * holds something. Its remainder plus a top-up from `replacementBatchId` makes
 * one small bag holding exactly one unit's worth, which feeds exactly one
 * unit. The run then continues from the replacement.
 *
 * Only the replacement is named: the tail, the top-up and the resulting size
 * are all arithmetic the server does from the run's own BOM snapshot, and a
 * client that computed them could disagree with it.
 */
export const rollOverBody = z
  .object({
    componentId: id,
    replacementBatchId: id,
  })
  .strict();

/** Swapping a fresh bag in for one whose stock ran out. */
export const swapSourcesBody = z
  .object({
    sources: z
      .array(sourceSelection)
      .min(1)
      .max(500)
      .refine(
        uniqueBy((source: { componentId: string }) => source.componentId),
        'One replacement batch per component',
      ),
  })
  .strict();

/**
 * A what-if over the whole shelf: several products, desired quantities, and
 * whether the components on hand can cover the lot.
 *
 * Read-only and run before any batch exists, which is why it names products
 * rather than bags — the point is to find out whether to start at all.
 */
export const simulateProductionBody = z
  .object({
    items: z
      .array(z.object({ productId: id, qty }).strict())
      .min(1)
      .max(50)
      .refine(
        uniqueBy((item: { productId: string }) => item.productId),
        'List each product once, with the total quantity wanted',
      ),
  })
  .strict();

const simulationComponent = z.object({
  componentId: id,
  sku: z.string(),
  name: z.string(),
  value: z.string().nullable(),
  unit: z.string(),
  /** Total across every product in the plan. */
  required: z.number(),
  onHand: z.number(),
  shortfall: z.number(),
  leftover: z.number(),
  /** Bags the draw spans, fullest first. Above one means a bag change. */
  bagsNeeded: z.number(),
  /** Leftover too small to build one more of anything in the plan. */
  strandedLeftover: z.number(),
  maxQtyPerUnit: z.number(),
  /** Quantity sitting on bags that are feeding runs already in flight. */
  onActiveRuns: z.number(),
});

export const simulationResponse = z.object({
  feasible: z.boolean(),
  /** Components that cannot cover the plan, worst first. */
  shortfalls: z.array(simulationComponent),
  demand: z.array(simulationComponent),
  products: z.array(
    z.object({
      productId: id,
      sku: z.string(),
      name: z.string(),
      qtyRequested: z.number(),
      /**
       * What this product could build with the shelf to itself. ADVISORY: it
       * ignores the other products competing for the same components, so it is
       * always at least what the plan can really deliver.
       */
      qtyIfAlone: z.number(),
      /** A product with no BOM cannot be planned at all. */
      hasBom: z.boolean(),
    }),
  ),
  /** How many times the whole plan could be repeated with current stock. */
  maxWholePlanRepeats: z.number(),
  /**
   * Quantity on bags feeding runs already in flight. Those runs will draw from
   * the same shelf, so a plan that only just fits may not once they close out.
   */
  hasActiveRunOverlap: z.boolean(),
});

export const listProductionQuery = pageQuery.merge(dateRangeQuery).extend({
  status: productionStatus.optional(),
  productId: id.optional(),
  q: z.string().trim().max(40).optional(),
});

const sourceView = z.object({
  componentId: id,
  sku: z.string(),
  name: z.string(),
  value: z.string().nullable(),
  qtyPerUnit: z.number(),
  componentBatchId: id,
  /** The code printed on the physical bag. */
  batchCode: z.string(),
  manufacturer: z.string().nullable(),
  lotRef: z.string().nullable(),
  qtyRemaining: z.number(),
  /** Units this bag alone could still cover: floor(remaining / qtyPerUnit). */
  unitsAvailable: z.number(),
  /**
   * A bridging bag built from a spent bag's tail plus a top-up. Shown so the
   * floor knows the bag must be used whole and in one go.
   */
  isRollOver: z.boolean(),
  /**
   * Pieces left that cannot make a unit. Non-zero here is exactly the case a
   * roll-over exists to absorb.
   */
  strandedQty: z.number(),
});

export const subBatchResponse = z.object({
  id,
  /** The identity printed on every unit in this sub-batch. */
  code: z.string(),
  sequence: z.number(),
  goodQty: z.number(),
  scrapQty: z.number(),
  note: z.string().nullable(),
  closedBy: z.object({ id, name: z.string() }),
  closedAt: dt,
  /** The immutable snapshot of which bag fed which component. */
  consumption: z.array(
    z.object({
      componentId: id,
      sku: z.string(),
      name: z.string(),
      value: z.string().nullable(),
      componentBatchId: id,
      batchCode: z.string(),
      manufacturer: z.string().nullable(),
      qtyConsumed: z.number(),
      /** Written off as damaged at this close-out, not built into a unit. */
      qtyDamaged: z.number(),
      /**
       * When the bag was a roll-over, the bags its pieces actually came from.
       * Empty for an ordinary bag. This is what keeps a recall exact across a
       * bag change: the tail's origin survives the bridge.
       */
      rollOverParts: z.array(
        z.object({
          componentBatchId: id,
          batchCode: z.string(),
          manufacturer: z.string().nullable(),
          lotRef: z.string().nullable(),
          qty: z.number(),
        }),
      ),
    }),
  ),
});

export const productionResponse = z.object({
  id,
  code: z.string(),
  status: productionStatus,
  product: z.object({ id, sku: z.string(), name: z.string() }),
  plannedQty: z.number(),
  note: z.string().nullable(),
  goodQtyTotal: z.number(),
  scrapQtyTotal: z.number(),
  subBatchCount: z.number(),
  createdBy: z.object({ id, name: z.string() }),
  createdAt: dt,
  startedAt: dt.nullable(),
  endedAt: dt.nullable(),
  cancelledAt: dt.nullable(),
});

export const productionDetailResponse = productionResponse.extend({
  /** The run's own BOM snapshot, immune to later BOM edits. */
  bomSnapshot: z.array(
    z.object({ componentId: id, sku: z.string(), name: z.string(), qtyPerUnit: z.number() }),
  ),
  /** The bags currently feeding the run. */
  activeSources: z.array(sourceView),
  /**
   * How many more units the CURRENTLY SELECTED bags can produce — bounded by
   * whichever bag runs out first. This is lower than the product's advisory
   * buildable figure, which sums every bag.
   */
  maxUnitsNow: z.number().nullable(),
  /** Bags with nothing left, needing a swap before the run continues. */
  exhaustedSources: z.array(sourceView),
  subBatches: z.array(subBatchResponse),
});

export const shortfallDetail = z.object({
  componentId: id,
  sku: z.string(),
  qtyPerUnit: z.number(),
  required: z.number(),
  componentBatchId: id.nullable(),
  batchCode: z.string().nullable(),
  available: z.number(),
  missing: z.number(),
});

export type StartProductionBody = z.infer<typeof startProductionBody>;
export type RollOverBody = z.infer<typeof rollOverBody>;
export type SimulateProductionBody = z.infer<typeof simulateProductionBody>;
export type SimulationResponse = z.infer<typeof simulationResponse>;
export type CloseSubBatchBody = z.infer<typeof closeSubBatchBody>;
export type SwapSourcesBody = z.infer<typeof swapSourcesBody>;
export type ListProductionQuery = z.infer<typeof listProductionQuery>;
export type ProductionResponse = z.infer<typeof productionResponse>;
export type ProductionDetailResponse = z.infer<typeof productionDetailResponse>;
export type SubBatchResponse = z.infer<typeof subBatchResponse>;
export type SourceView = z.infer<typeof sourceView>;
