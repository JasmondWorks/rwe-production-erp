import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  optionalText,
  pageQuery,
  qty,
  sortDir,
} from '../../../shared/schemas.js';

/** One bag as entered on the delivery form. */
export const componentBatchInput = z
  .object({
    componentId: id,
    manufacturerId: id,
    qty,
    /** The manufacturer's own lot or date code, printed on the bag. */
    lotRef: optionalText(80),
    unitCost: z.number().nonnegative().max(1_000_000).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    note: optionalText(500),
  })
  .strict();

export const listComponentBatchesQuery = pageQuery.extend({
  componentId: id.optional(),
  manufacturerId: id.optional(),
  supplierId: id.optional(),
  deliveryId: id.optional(),
  /** The production source picker only offers bags with stock left. */
  hasStock: boolQuery.optional(),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['code', 'arrivalDate', 'qtyRemaining']).default('arrivalDate'),
  dir: sortDir,
});

export const codeParam = z.object({
  code: z.string().trim().min(3).max(40).toUpperCase(),
});

export const batchIdParam = z.object({ batchId: id });

export const adjustmentReason = z.enum([
  'COUNT_CORRECTION',
  'DAMAGED',
  'LOST',
  'FOUND',
  'OTHER',
]);

/**
 * A DECREASE draws down the named bag. An INCREASE creates a NEW adjustment
 * bag with its own printed code, rather than raising qtyReceived — "received"
 * must keep meaning what actually arrived, and found stock is physically a
 * separate bag anyway.
 */
export const adjustBatchBody = z
  .object({
    direction: z.enum(['INCREASE', 'DECREASE']),
    qty,
    reason: adjustmentReason,
    note: z.string().trim().min(5).max(500).optional(),
  })
  .strict()
  .refine((v) => v.reason !== 'OTHER' || Boolean(v.note), {
    path: ['note'],
    message: 'Note is required when the reason is OTHER',
  });

export const componentBatchResponse = z.object({
  id,
  /** Printed and attached to the physical bag. */
  code: z.string(),
  component: z.object({
    id,
    sku: z.string(),
    name: z.string(),
    value: z.string().nullable(),
    unit: z.string(),
  }),
  manufacturer: z.object({ id, name: z.string() }),
  supplier: z.object({ id, name: z.string() }).nullable(),
  delivery: z.object({ id, code: z.string() }).nullable(),
  qtyReceived: z.number(),
  qtyRemaining: z.number(),
  qtyConsumed: z.number(),
  isExhausted: z.boolean(),
  lotRef: z.string().nullable(),
  departureDate: dt.nullable(),
  arrivalDate: dt,
  note: z.string().nullable(),
  createdAt: dt,
});

export type ComponentBatchInput = z.infer<typeof componentBatchInput>;
export type ListComponentBatchesQuery = z.infer<typeof listComponentBatchesQuery>;
export type AdjustBatchBody = z.infer<typeof adjustBatchBody>;
export type ComponentBatchResponse = z.infer<typeof componentBatchResponse>;
