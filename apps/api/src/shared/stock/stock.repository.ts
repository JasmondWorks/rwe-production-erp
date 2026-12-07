import type { Prisma } from '@prisma/client';

import type { Allocation } from './fifo.js';
import type { OpenLot } from './fifo.js';

/**
 * Lot-level operations shared by receipts, adjustments, batch completion and
 * opening balance. Lives in shared/ rather than a module because four modules
 * need exactly these reads and writes, and duplicating the guarded update is
 * how negative stock gets introduced.
 */
export const stockRepository = {
  /**
   * Locks every open lot for these components, oldest first.
   *
   * FOR UPDATE serialises competing batches at the row level, and the fixed
   * ORDER BY matters: locking in a consistent order across transactions is what
   * prevents deadlocks when two batches need the same two components.
   */
  lockOpenLots: (tx: Prisma.TransactionClient, componentIds: readonly string[]) =>
    componentIds.length === 0
      ? Promise.resolve([] as OpenLot[])
      : tx.$queryRaw<OpenLot[]>`
          SELECT "id", "componentId", "qtyRemaining"
          FROM "StockLot"
          WHERE "componentId" = ANY(${componentIds}::text[])
            AND "qtyRemaining" > 0
          ORDER BY "componentId", "receivedAt", "createdAt"
          FOR UPDATE
        `,

  /** On-hand per component: the sum of open lot remainders, never a counter. */
  onHandFor: async (
    tx: Prisma.TransactionClient,
    componentIds: readonly string[],
  ): Promise<Map<string, number>> => {
    if (componentIds.length === 0) return new Map();

    const rows = await tx.$queryRaw<{ componentId: string; onHand: bigint }[]>`
      SELECT "componentId", COALESCE(SUM("qtyRemaining"), 0) AS "onHand"
      FROM "StockLot"
      WHERE "componentId" = ANY(${componentIds}::text[])
      GROUP BY "componentId"
    `;

    return new Map(rows.map((row) => [row.componentId, Number(row.onHand)]));
  },

  /**
   * Draws down one lot, guarded.
   *
   * The `qtyRemaining >= qty` predicate is the real safety net: if a concurrent
   * transaction got there first the UPDATE matches no row, and we fail loudly
   * rather than writing a negative remainder.
   */
  consumeLot: async (
    tx: Prisma.TransactionClient,
    lotId: string,
    qty: number,
  ): Promise<void> => {
    const updated = await tx.$executeRaw`
      UPDATE "StockLot"
      SET "qtyRemaining" = "qtyRemaining" - ${qty}
      WHERE "id" = ${lotId} AND "qtyRemaining" >= ${qty}
    `;

    if (updated !== 1) {
      throw new Error(
        `Guarded lot update failed for ${lotId}: another transaction consumed it first`,
      );
    }
  },

  /** Applies an allocation plan and writes one movement per lot touched. */
  consumeLots: async (
    tx: Prisma.TransactionClient,
    plan: readonly Allocation[],
    context: {
      type: 'BATCH_USE' | 'ADJUSTMENT';
      batchId?: string;
      reason?: Prisma.StockMovementCreateManyInput['reason'];
      note?: string;
      userId: string;
    },
  ): Promise<void> => {
    for (const allocation of plan) {
      await stockRepository.consumeLot(tx, allocation.lotId, allocation.qty);
    }

    await tx.stockMovement.createMany({
      data: plan.map((allocation) => ({
        componentId: allocation.componentId,
        lotId: allocation.lotId,
        // Consumption is negative in the ledger.
        qty: -allocation.qty,
        type: context.type,
        batchId: context.batchId ?? null,
        reason: context.reason ?? null,
        note: context.note ?? null,
        createdById: context.userId,
      })),
    });
  },

  /** Creates a lot and its opening movement together. */
  addLot: async (
    tx: Prisma.TransactionClient,
    input: {
      componentId: string;
      supplierId?: string | null;
      receiptLineId?: string | null;
      source: 'RECEIPT' | 'ADJUSTMENT' | 'OPENING';
      qty: number;
      lotRef?: string | null;
      receivedAt: Date;
      movementType: 'RECEIPT' | 'ADJUSTMENT';
      reason?: Prisma.StockMovementCreateInput['reason'];
      note?: string | null;
      userId: string;
    },
  ): Promise<{ lotId: string }> => {
    const lot = await tx.stockLot.create({
      data: {
        componentId: input.componentId,
        supplierId: input.supplierId ?? null,
        receiptLineId: input.receiptLineId ?? null,
        source: input.source,
        qtyReceived: input.qty,
        qtyRemaining: input.qty,
        lotRef: input.lotRef ?? null,
        receivedAt: input.receivedAt,
      },
      select: { id: true },
    });

    await tx.stockMovement.create({
      data: {
        componentId: input.componentId,
        lotId: lot.id,
        qty: input.qty,
        type: input.movementType,
        receiptLineId: input.receiptLineId ?? null,
        reason: input.reason ?? null,
        note: input.note ?? null,
        createdById: input.userId,
      },
    });

    return { lotId: lot.id };
  },

  /** True when a component has any ledger history (guards opening balance). */
  hasMovements: async (
    tx: Prisma.TransactionClient,
    componentIds: readonly string[],
  ): Promise<Set<string>> => {
    if (componentIds.length === 0) return new Set();

    const rows = await tx.$queryRaw<{ componentId: string }[]>`
      SELECT DISTINCT "componentId"
      FROM "StockMovement"
      WHERE "componentId" = ANY(${componentIds}::text[])
    `;

    return new Set(rows.map((row) => row.componentId));
  },
};
