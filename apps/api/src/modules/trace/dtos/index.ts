import { z } from 'zod';

import { dt, id } from '../../../shared/schemas.js';

export const traceCodeParam = z.object({
  code: z.string().trim().min(3).max(40).toUpperCase(),
});

/** Where a bag came from — the backward half of the chain. */
const bagOrigin = z.object({
  componentBatchId: id,
  batchCode: z.string(),
  component: z.object({ id, sku: z.string(), name: z.string(), value: z.string().nullable() }),
  manufacturer: z.object({ id, name: z.string() }),
  supplier: z.object({ id, name: z.string() }).nullable(),
  delivery: z.object({ id, code: z.string(), reference: z.string().nullable() }).nullable(),
  lotRef: z.string().nullable(),
  departureDate: dt.nullable(),
  arrivalDate: dt,
});

/** Where units went — the forward half. */
const shipmentDestination = z.object({
  shipmentId: id,
  shipmentCode: z.string(),
  shippedAt: dt,
  reference: z.string().nullable(),
  distributor: z.object({ id, name: z.string() }),
  qty: z.number(),
});

/**
 * Backward and forward from one printed unit ID.
 *
 * This is what someone holding a board asks: what is in it, and who else got
 * boards from the same block.
 */
export const subBatchTraceResponse = z.object({
  subBatch: z.object({
    id,
    code: z.string(),
    sequence: z.number(),
    runCode: z.string(),
    runStatus: z.string(),
    product: z.object({ id, sku: z.string(), name: z.string() }),
    goodQty: z.number(),
    scrapQty: z.number(),
    shippedQty: z.number(),
    remaining: z.number(),
    closedBy: z.object({ id, name: z.string() }),
    closedAt: dt,
  }),
  /** Exactly which bag fed which component, with how much came out of it. */
  consumption: z.array(bagOrigin.extend({ qtyConsumed: z.number() })),
  shipments: z.array(shipmentDestination),
});

/**
 * The recall query: start from a bag and find every unit that contains it.
 *
 * Read from recorded rows, not inferred from allocation order — which is the
 * whole reason bags are chosen explicitly.
 */
export const componentBatchTraceResponse = z.object({
  bag: bagOrigin.extend({
    qtyReceived: z.number(),
    qtyRemaining: z.number(),
    qtyConsumed: z.number(),
  }),
  subBatches: z.array(
    z.object({
      subBatchId: id,
      subBatchCode: z.string(),
      runCode: z.string(),
      product: z.object({ id, sku: z.string(), name: z.string() }),
      goodQty: z.number(),
      qtyConsumed: z.number(),
      closedAt: dt,
      shipments: z.array(shipmentDestination),
    }),
  ),
  /** Every distributor that received a unit containing this bag. */
  affectedDistributors: z.array(
    z.object({ id, name: z.string(), unitsReceived: z.number() }),
  ),
  /** Units from affected sub-batches that have NOT shipped — still recallable. */
  unshippedUnits: z.number(),
});

/** A party's whole footprint: every bag, and everywhere its parts ended up. */
export const partyTraceResponse = z.object({
  party: z.object({ id, name: z.string(), kind: z.enum(['MANUFACTURER', 'SUPPLIER']) }),
  batchCount: z.number(),
  qtyReceivedTotal: z.number(),
  bags: z.array(
    bagOrigin.extend({
      qtyReceived: z.number(),
      qtyRemaining: z.number(),
      subBatchCodes: z.array(z.string()),
    }),
  ),
  affectedDistributors: z.array(
    z.object({ id, name: z.string(), unitsReceived: z.number() }),
  ),
});

export type SubBatchTraceResponse = z.infer<typeof subBatchTraceResponse>;
export type ComponentBatchTraceResponse = z.infer<typeof componentBatchTraceResponse>;
export type PartyTraceResponse = z.infer<typeof partyTraceResponse>;
