import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  isNestedPlacement,
  nonEmptyObject,
  notFuture,
  optionalText,
  pageQuery,
  partyRef,
  placementFields,
  placementResponse,
  placementRule,
  qty,
  sortDir,
} from '../../../shared/schemas.js';

/** Bags in one batch, and the most one batch may total. */
const MAX_BAGS = 200;
const MAX_BATCH_QTY = 1_000_000_000;

/**
 * One component within a received shipment: who made it, and the bags it came
 * in. A different lot or maker of the same component is a separate batch.
 */
export const receivedBatch = z
  .object({
    componentId: id,
    /** Who MADE it. A typed name is created on the spot. */
    manufacturer: partyRef,
    /** The manufacturer's own lot or date code, printed on the bag. */
    lotRef: optionalText(80),
    /** The quantity in each bag; they need not match. */
    bags: z
      .array(qty)
      .min(1, 'A batch needs at least one bag')
      .max(MAX_BAGS)
      .refine(
        (bags) => bags.reduce((sum, bag) => sum + bag, 0) <= MAX_BATCH_QTY,
        'That is too many units for one batch',
      ),
    unitCost: z.number().nonnegative().max(1_000_000).optional(),
    currency: z.string().trim().length(3).toUpperCase().optional(),
    /** Where it goes in the store. */
    ...placementFields,
    note: optionalText(500),
  })
  .strict()
  .refine(isNestedPlacement, placementRule);

/**
 * Receiving one shipment — the whole intake flow.
 *
 * Supplier and dates belong to the shipment; each entry in `batches` becomes
 * a component batch with its own printed code. All of it saves or none does.
 */
export const receiveShipmentBody = z
  .object({
    /** Who SOLD it to us. A typed name is created on the spot. */
    supplier: partyRef,
    departureDate: z.coerce.date().optional(),
    /** Defaults to today when omitted. */
    arrivalDate: z.coerce
      .date()
      .refine(notFuture, 'Arrival cannot be in the future')
      .optional(),
    note: optionalText(500),
    batches: z.array(receivedBatch).min(1, 'Add at least one component batch').max(50),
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

/** Only where a batch sits may change after intake; the rest is history. */
export const updateComponentBatchBody = z
  .object(placementFields)
  .strict()
  .refine(nonEmptyObject, 'At least one field is required')
  .refine(isNestedPlacement, placementRule);

export const listComponentBatchesQuery = pageQuery.extend({
  componentId: id.optional(),
  manufacturerId: id.optional(),
  supplierId: id.optional(),
  /** The production source picker only offers batches with stock left. */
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
 * A DECREASE draws down the named batch. An INCREASE creates a NEW adjustment
 * batch with its own printed code, rather than raising qtyReceived — "received"
 * must keep meaning what actually arrived, and found stock is physically a
 * separate batch anyway.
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
  /** Printed on the label of every bag in the batch. */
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
  /** Null only on batches logged while these were still optional. */
  manufacturer: z.object({ id, name: z.string() }).nullable(),
  supplier: z.object({ id, name: z.string() }).nullable(),
  qtyReceived: z.number(),
  qtyRemaining: z.number(),
  qtyConsumed: z.number(),
  isExhausted: z.boolean(),
  lotRef: z.string().nullable(),
  /** Where the batch sits in the store. */
  ...placementResponse,
  /** What arrived in each bag, in label order. Not drawn down. */
  bags: z.array(z.number()),
  /** Null for batches logged before shipments, and for stock found in a count. */
  shipmentCode: z.string().nullable(),
  departureDate: dt.nullable(),
  arrivalDate: dt,
  note: z.string().nullable(),
  createdAt: dt,
});

export const receivedShipmentResponse = z.object({
  id,
  code: z.string(),
  batches: z.array(componentBatchResponse),
});

export type ReceiveShipmentBody = z.infer<typeof receiveShipmentBody>;
export type UpdateComponentBatchBody = z.infer<typeof updateComponentBatchBody>;
export type ReceivedShipmentResponse = z.infer<typeof receivedShipmentResponse>;
export type ListComponentBatchesQuery = z.infer<typeof listComponentBatchesQuery>;
export type AdjustBatchBody = z.infer<typeof adjustBatchBody>;
export type ComponentBatchResponse = z.infer<typeof componentBatchResponse>;
