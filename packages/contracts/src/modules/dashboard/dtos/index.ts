import { z } from 'zod';

import { dt, id } from '../../../shared/schemas.js';

export const dashboardResponse = z.object({
  lowStock: z.object({
    count: z.number(),
    /** Furthest below reorder level first — the ones to order today. */
    items: z.array(
      z.object({
        componentId: id,
        sku: z.string(),
        name: z.string(),
        value: z.string().nullable(),
        onHand: z.number(),
        reorderLevel: z.number(),
        shortfall: z.number(),
      }),
    ),
  }),
  activeRuns: z.object({
    count: z.number(),
    items: z.array(
      z.object({
        id,
        code: z.string(),
        productSku: z.string(),
        plannedQty: z.number(),
        goodSoFar: z.number(),
        /** Bags that ran dry and need swapping before the run continues. */
        exhaustedSources: z.number(),
        startedAt: dt.nullable(),
      }),
    ),
  }),
  /** The last bags logged in, newest first — each one a printed label. */
  recentIntake: z.array(
    z.object({
      id,
      code: z.string(),
      componentSku: z.string(),
      componentName: z.string(),
      manufacturerName: z.string().nullable(),
      qtyReceived: z.number(),
      arrivalDate: dt,
    }),
  ),
  /** What production has produced, by product, across all closed blocks. */
  finishedStock: z.array(
    z.object({
      productId: id,
      sku: z.string(),
      name: z.string(),
      onHand: z.number(),
      subBatchCount: z.number(),
    }),
  ),
});

export type DashboardResponse = z.infer<typeof dashboardResponse>;
