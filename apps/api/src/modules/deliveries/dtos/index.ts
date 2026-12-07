import { z } from 'zod';

import { componentBatchInput, componentBatchResponse } from '../../component-batches/dtos/index.js';
import {
  dateRangeQuery,
  dt,
  id,
  notFuture,
  optionalText,
  pageQuery,
} from '../../../shared/schemas.js';

/**
 * One order arrival. `batches` is one entry per physical bag — several bags of
 * the SAME component is normal and allowed.
 */
export const createDeliveryBody = z
  .object({
    supplierId: id,
    reference: optionalText(80),
    departureDate: z.coerce.date().optional(),
    /** Defaults to today when omitted. */
    arrivalDate: z.coerce
      .date()
      .refine(notFuture, 'Arrival cannot be in the future')
      .optional(),
    note: optionalText(500),
    batches: z.array(componentBatchInput).min(1).max(200),
  })
  .strict()
  .refine(
    (v) =>
      v.departureDate === undefined ||
      v.arrivalDate === undefined ||
      v.departureDate <= v.arrivalDate,
    { path: ['departureDate'], message: 'Departure cannot be after arrival' },
  );

export const listDeliveriesQuery = pageQuery.merge(dateRangeQuery).extend({
  supplierId: id.optional(),
  /** Matches the delivery code or the supplier's reference. */
  q: z.string().trim().max(80).optional(),
});

export const deliveryResponse = z.object({
  id,
  code: z.string(),
  supplier: z.object({ id, name: z.string() }),
  reference: z.string().nullable(),
  departureDate: dt.nullable(),
  arrivalDate: dt,
  note: z.string().nullable(),
  batchCount: z.number(),
  totalQty: z.number(),
  createdBy: z.object({ id, name: z.string() }),
  createdAt: dt,
});

export const deliveryDetailResponse = deliveryResponse.extend({
  /** Each bag, with the code to print and attach. */
  batches: z.array(componentBatchResponse),
});

export type CreateDeliveryBody = z.infer<typeof createDeliveryBody>;
export type ListDeliveriesQuery = z.infer<typeof listDeliveriesQuery>;
export type DeliveryResponse = z.infer<typeof deliveryResponse>;
export type DeliveryDetailResponse = z.infer<typeof deliveryDetailResponse>;
