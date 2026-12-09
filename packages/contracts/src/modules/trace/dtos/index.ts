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
  manufacturer: z.object({ id, name: z.string() }).nullable(),
  supplier: z.object({ id, name: z.string() }).nullable(),
  lotRef: z.string().nullable(),
  departureDate: dt.nullable(),
  arrivalDate: dt,
});

/**
 * Backward from one printed unit ID: what went into it.
 *
 * This is what someone holding a board asks — which bag each part came out of,
 * and who made it.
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
    closedBy: z.object({ id, name: z.string() }),
    closedAt: dt,
  }),
  /** Exactly which bag fed which component, with how much came out of it. */
  consumption: z.array(
    bagOrigin.extend({
      qtyConsumed: z.number(),
      /**
       * When the bag was a roll-over bridge, the bags its pieces actually came
       * from. A bridge has no maker of its own, so without this the trace
       * would stop precisely where the provenance question is being asked.
       */
      rollOverParts: z.array(
        z.object({
          componentBatchId: id,
          batchCode: z.string(),
          manufacturer: z.string().nullable(),
          supplier: z.string().nullable(),
          lotRef: z.string().nullable(),
          qty: z.number(),
        }),
      ),
    }),
  ),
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
  /**
   * Roll-over bridges this bag poured into. Units reached through one of these
   * are listed below exactly as directly-consumed units are — a recall that
   * ignored them would under-report, which is the one error that matters.
   */
  rollOverBridges: z.array(
    z.object({ componentBatchId: id, batchCode: z.string(), qty: z.number() }),
  ),
  subBatches: z.array(
    z.object({
      subBatchId: id,
      subBatchCode: z.string(),
      runCode: z.string(),
      product: z.object({ id, sku: z.string(), name: z.string() }),
      goodQty: z.number(),
      qtyConsumed: z.number(),
      closedAt: dt,
    }),
  ),
  /** Total good units across every affected block. */
  affectedUnits: z.number(),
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
});

export type SubBatchTraceResponse = z.infer<typeof subBatchTraceResponse>;
export type ComponentBatchTraceResponse = z.infer<typeof componentBatchTraceResponse>;
export type PartyTraceResponse = z.infer<typeof partyTraceResponse>;
