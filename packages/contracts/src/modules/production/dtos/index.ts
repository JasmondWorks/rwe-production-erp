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
 */
export const closeSubBatchBody = z
  .object({
    goodQty: nonNegQty,
    scrapQty: nonNegQty.default(0),
    note: optionalText(500),
    /**
     * Whether to keep the run open afterwards. A run continues only once the
     * exhausted bags have been swapped, which is why closing is a separate
     * step from swapping.
     */
    endRun: z.boolean().default(false),
  })
  .strict()
  .refine((v) => v.goodQty + v.scrapQty > 0, {
    path: ['goodQty'],
    message: 'Record at least one unit, good or scrap',
  });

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
      componentBatchId: id,
      batchCode: z.string(),
      manufacturer: z.string().nullable(),
      qtyConsumed: z.number(),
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
export type CloseSubBatchBody = z.infer<typeof closeSubBatchBody>;
export type SwapSourcesBody = z.infer<typeof swapSourcesBody>;
export type ListProductionQuery = z.infer<typeof listProductionQuery>;
export type ProductionResponse = z.infer<typeof productionResponse>;
export type ProductionDetailResponse = z.infer<typeof productionDetailResponse>;
export type SubBatchResponse = z.infer<typeof subBatchResponse>;
export type SourceView = z.infer<typeof sourceView>;
