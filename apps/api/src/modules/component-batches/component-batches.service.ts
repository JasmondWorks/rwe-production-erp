import type { Prisma } from '@prisma/client';

import { withSerializableTx } from '../../shared/db/transaction.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode, issueCodes } from '../../shared/utils/codes.js';
import type { AuthUser } from '../../types/express.js';

import {
  componentBatchesRepository,
  type BatchRow,
} from './component-batches.repository.js';
import type {
  AdjustBatchBody,
  ComponentBatchInput,
  ComponentBatchResponse,
  ListComponentBatchesQuery,
} from '@erp/contracts/modules/component-batches/dtos/index';

function toBatchResponse(row: BatchRow): ComponentBatchResponse {
  return {
    id: row.id,
    code: row.code,
    component: {
      id: row.componentId,
      sku: row.componentSku,
      name: row.componentName,
      value: row.componentValue,
      unit: row.componentUnit,
    },
    manufacturer: { id: row.manufacturerId, name: row.manufacturerName },
    supplier:
      row.supplierId && row.supplierName
        ? { id: row.supplierId, name: row.supplierName }
        : null,
    delivery:
      row.deliveryId && row.deliveryCode
        ? { id: row.deliveryId, code: row.deliveryCode }
        : null,
    qtyReceived: row.qtyReceived,
    qtyRemaining: row.qtyRemaining,
    qtyConsumed: componentBatchesRepository.consumedFor(row),
    isExhausted: row.qtyRemaining === 0,
    lotRef: row.lotRef,
    departureDate: row.departureDate?.toISOString() ?? null,
    arrivalDate: row.arrivalDate.toISOString(),
    note: row.note,
    createdAt: row.createdAt.toISOString(),
  };
}

export const componentBatchesService = {
  async list(
    query: ListComponentBatchesQuery,
  ): Promise<{ batches: ComponentBatchResponse[]; meta: PageMeta }> {
    const { rows, total } = await componentBatchesRepository.listRows(
      {
        componentId: query.componentId,
        manufacturerId: query.manufacturerId,
        supplierId: query.supplierId,
        deliveryId: query.deliveryId,
        hasStock: query.hasStock,
        q: query.q,
      },
      query.sort,
      query.dir,
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      batches: rows.map(toBatchResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<ComponentBatchResponse> {
    const row = await componentBatchesRepository.findRowById(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such component batch');
    return toBatchResponse(row);
  },

  /** Looks a bag up by the code printed on its label. */
  async getByCode(code: string): Promise<ComponentBatchResponse> {
    const row = await componentBatchesRepository.findRowByCode(code);
    if (!row) throw new NotFoundError('NOT_FOUND', `No component batch with code ${code}`);
    return toBatchResponse(row);
  },

  /**
   * Creates the bags for a delivery. Caller owns the transaction, so the codes
   * it mints roll back with everything else.
   *
   * Several bags of the SAME component in one delivery is normal and allowed —
   * that is what "different components would be in bags" means in practice,
   * and two bags of 100nF from different manufacturers must stay distinct.
   */
  async createForDelivery(
    tx: Prisma.TransactionClient,
    input: {
      deliveryId: string;
      supplierId: string;
      departureDate: Date | null;
      arrivalDate: Date;
      batches: readonly ComponentBatchInput[];
      userId: string;
    },
  ): Promise<string[]> {
    // One counter update for the whole delivery rather than one per bag.
    const codes = await issueCodes(tx, CODE_PREFIX.COMPONENT_BATCH, input.batches.length);

    const rows = input.batches.map((batch, index) => ({
      code: codes[index]!,
      componentId: batch.componentId,
      manufacturerId: batch.manufacturerId,
      deliveryId: input.deliveryId,
      supplierId: input.supplierId,
      qtyReceived: batch.qty,
      qtyRemaining: batch.qty,
      lotRef: batch.lotRef ?? null,
      departureDate: input.departureDate,
      arrivalDate: input.arrivalDate,
      unitCost: batch.unitCost ?? null,
      currency: batch.currency ?? null,
      note: batch.note ?? null,
      createdById: input.userId,
    }));

    await componentBatchesRepository.insertMany(rows, tx);

    // The ledger needs the generated ids, which createMany does not return.
    const created = await tx.componentBatch.findMany({
      where: { code: { in: codes } },
      select: { id: true, code: true, componentId: true, qtyReceived: true },
    });

    await componentBatchesRepository.insertMovements(
      created.map((batch) => ({
        componentId: batch.componentId,
        componentBatchId: batch.id,
        qty: batch.qtyReceived,
        type: 'RECEIPT' as const,
        createdById: input.userId,
      })),
      tx,
    );

    return codes;
  },

  /**
   * Adjusts stock for one bag.
   *
   * A DECREASE draws down the named bag. An INCREASE creates a NEW bag with its
   * own printed code rather than raising qtyReceived — "received" has to keep
   * meaning what actually arrived, and found stock is a separate physical bag.
   */
  async adjust(
    batchId: string,
    input: AdjustBatchBody,
    user: AuthUser,
  ): Promise<ComponentBatchResponse> {
    const existing = await componentBatchesRepository.findById(batchId);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such component batch');

    if (input.direction === 'DECREASE') {
      await withSerializableTx(async (tx) => {
        const [locked] = await componentBatchesRepository.lockByIds([batchId], tx);
        if (!locked) throw new NotFoundError('NOT_FOUND', 'No such component batch');

        if (locked.qtyRemaining < input.qty) {
          throw new ConflictError(
            'INSUFFICIENT_STOCK',
            `Batch holds ${locked.qtyRemaining}, cannot remove ${input.qty}`,
          );
        }

        await componentBatchesRepository.drawDown(batchId, input.qty, tx);
        await componentBatchesRepository.insertMovements(
          [
            {
              componentId: locked.componentId,
              componentBatchId: batchId,
              qty: -input.qty,
              type: 'ADJUSTMENT',
              reason: input.reason,
              note: input.note ?? null,
              createdById: user.id,
            },
          ],
          tx,
        );
      });

      return this.getById(batchId);
    }

    // INCREASE: a new bag, inheriting the original's identity so the trace
    // still points at the right component and manufacturer.
    const newBatchId = await withSerializableTx(async (tx) => {
      const code = await issueCode(tx, CODE_PREFIX.COMPONENT_BATCH);

      const created = await tx.componentBatch.create({
        data: {
          code,
          componentId: existing.componentId,
          manufacturerId: existing.manufacturerId,
          supplierId: existing.supplierId,
          // Deliberately no delivery: nothing arrived.
          qtyReceived: input.qty,
          qtyRemaining: input.qty,
          lotRef: existing.lotRef,
          arrivalDate: new Date(),
          note: `Adjustment from ${existing.code}: ${input.reason}${
            input.note ? ` — ${input.note}` : ''
          }`,
          createdById: user.id,
        },
        select: { id: true, componentId: true },
      });

      await componentBatchesRepository.insertMovements(
        [
          {
            componentId: created.componentId,
            componentBatchId: created.id,
            qty: input.qty,
            type: 'ADJUSTMENT',
            reason: input.reason,
            note: input.note ?? null,
            createdById: user.id,
          },
        ],
        tx,
      );

      return created.id;
    });

    return this.getById(newBatchId);
  },

  /** Throws unless every named bag exists and belongs to the expected component. */
  async assertUsableSources(
    pairs: readonly { componentId: string; componentBatchId: string }[],
  ): Promise<void> {
    for (const pair of pairs) {
      const batch = await componentBatchesRepository.findById(pair.componentBatchId);
      if (!batch) {
        throw new NotFoundError('NOT_FOUND', `No such component batch: ${pair.componentBatchId}`);
      }
      if (batch.componentId !== pair.componentId) {
        throw new ConflictError(
          'BATCH_COMPONENT_MISMATCH',
          `Batch ${batch.code} does not hold the component it was selected for`,
        );
      }
      if (batch.qtyRemaining <= 0) {
        throw new ConflictError('BATCH_EXHAUSTED', `Batch ${batch.code} is empty`);
      }
    }
  },
};
