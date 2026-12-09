import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  notFuture,
  optionalText,
  pageQuery,
  partyRef,
  qty,
  sortDir,
} from '../../../shared/schemas.js';

/**
 * Logging ONE physical bag into inventory — the whole intake flow.
 *
 * Manufacturer and supplier take a partyRef rather than an id, so a name that
 * is not in the system yet is created as part of the same request instead of
 * sending the user away to a master-data screen mid-count.
 */
export const createComponentBatchBody = z
  .object({
    componentId: id,
    /** Who MADE it. Often unknown — a brokered bag may carry no maker's mark. */
    manufacturer: partyRef.optional(),
    /** Who sold it to us. Unknown for an opening balance or a free sample. */
    supplier: partyRef.optional(),
    qty,
    /** The manufacturer's own lot or date code, printed on the bag. */
    lotRef: optionalText(80),
    departureDate: z.coerce.date().optional(),
    /** Defaults to today when omitted. */
    arrivalDate: z.coerce
      .date()
      .refine(notFuture, 'Arrival cannot be in the future')
      .optional(),
    unitCost: z.number().nonnegative().max(1_000_000).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    note: optionalText(500),
  })
  .strict()
  .refine(
    (v) =>
      v.departureDate === undefined ||
      v.arrivalDate === undefined ||
      v.departureDate <= v.arrivalDate,
    { path: ['departureDate'], message: 'Departure cannot be after arrival' },
  );

export const batchKind = z.enum(['STANDARD', 'ROLL_OVER']);

export const listComponentBatchesQuery = pageQuery.extend({
  componentId: id.optional(),
  manufacturerId: id.optional(),
  supplierId: id.optional(),
  /** The production source picker only offers bags with stock left. */
  hasStock: boolQuery.optional(),
  q: z.string().trim().max(80).optional(),
  sort: z.enum(['code', 'arrivalDate', 'qtyRemaining']).default('arrivalDate'),
  /**
   * Pickers offering a bag to a production run pass `STANDARD`: a roll-over
   * belongs to the run that built it and must not be selectable elsewhere.
   * The stock list leaves this unset so roll-overs stay visible on the shelf.
   */
  kind: batchKind.optional(),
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
  /** A roll-over is a bridging bag, not one received from a supplier. */
  kind: batchKind,
  component: z.object({
    id,
    sku: z.string(),
    name: z.string(),
    value: z.string().nullable(),
    unit: z.string(),
  }),
  manufacturer: z.object({ id, name: z.string() }).nullable(),
  supplier: z.object({ id, name: z.string() }).nullable(),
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

export type CreateComponentBatchBody = z.infer<typeof createComponentBatchBody>;
export type ListComponentBatchesQuery = z.infer<typeof listComponentBatchesQuery>;
export type AdjustBatchBody = z.infer<typeof adjustBatchBody>;
export type ComponentBatchResponse = z.infer<typeof componentBatchResponse>;
