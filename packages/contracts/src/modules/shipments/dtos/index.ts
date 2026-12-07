import { z } from 'zod';

import {
  dateRangeQuery,
  dt,
  id,
  notFuture,
  optionalText,
  pageQuery,
  qty,
  uniqueBy,
} from '../../../shared/schemas.js';

/**
 * Lines reference a SUB-BATCH, not a run: the sub-batch code is the identity
 * physically printed on the units being shipped.
 */
export const createShipmentBody = z
  .object({
    distributorId: id,
    shippedAt: z.coerce
      .date()
      .refine(notFuture, 'Shipped date cannot be in the future')
      .optional(),
    reference: optionalText(80),
    note: optionalText(500),
    lines: z
      .array(z.object({ subBatchId: id, qty }).strict())
      .min(1)
      .max(100)
      .refine(
        uniqueBy((line: { subBatchId: string }) => line.subBatchId),
        'A sub-batch can appear only once per shipment',
      ),
  })
  .strict();

export const listShipmentsQuery = pageQuery.merge(dateRangeQuery).extend({
  distributorId: id.optional(),
  subBatchId: id.optional(),
  /** Matches the shipment code or the reference. */
  q: z.string().trim().max(80).optional(),
});

export const shipmentResponse = z.object({
  id,
  code: z.string(),
  distributor: z.object({ id, name: z.string() }),
  shippedAt: dt,
  reference: z.string().nullable(),
  note: z.string().nullable(),
  lineCount: z.number(),
  totalQty: z.number(),
  createdBy: z.object({ id, name: z.string() }),
  createdAt: dt,
});

export const shipmentDetailResponse = shipmentResponse.extend({
  lines: z.array(
    z.object({
      id,
      subBatchId: id,
      /** The ID printed on every unit in this line. */
      subBatchCode: z.string(),
      product: z.object({ id, sku: z.string(), name: z.string() }),
      qty: z.number(),
    }),
  ),
});

/** Finished goods available to ship, by sub-batch. */
export const finishedStockQuery = pageQuery.extend({
  productId: id.optional(),
  /** Hide sub-batches already fully shipped. */
  availableOnly: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});

export const finishedStockRow = z.object({
  subBatchId: id,
  subBatchCode: z.string(),
  runCode: z.string(),
  product: z.object({ id, sku: z.string(), name: z.string() }),
  goodQty: z.number(),
  shippedQty: z.number(),
  remaining: z.number(),
  closedAt: dt,
});

export type CreateShipmentBody = z.infer<typeof createShipmentBody>;
export type ListShipmentsQuery = z.infer<typeof listShipmentsQuery>;
export type ShipmentResponse = z.infer<typeof shipmentResponse>;
export type ShipmentDetailResponse = z.infer<typeof shipmentDetailResponse>;
export type FinishedStockQuery = z.infer<typeof finishedStockQuery>;
export type FinishedStockRow = z.infer<typeof finishedStockRow>;
