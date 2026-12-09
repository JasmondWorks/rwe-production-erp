import { withSerializableTx } from '../../shared/db/transaction.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode } from '../../shared/utils/codes.js';
import { manufacturersService } from '../manufacturers/manufacturers.service.js';
import { suppliersService } from '../suppliers/suppliers.service.js';
import type { AuthUser } from '../../types/express.js';

import {
  componentBatchesRepository,
  type BatchRow,
} from './component-batches.repository.js';
import type {
  AdjustBatchBody,
  ComponentBatchResponse,
  CreateComponentBatchBody,
  ListComponentBatchesQuery,
} from '@erp/contracts/modules/component-batches/dtos/index';

function toBatchResponse(row: BatchRow): ComponentBatchResponse {
  return {
    id: row.id,
    code: row.code,
    kind: row.kind,
    component: {
      id: row.componentId,
      sku: row.componentSku,
      name: row.componentName,
      value: row.componentValue,
      unit: row.componentUnit,
    },
    manufacturer:
      row.manufacturerId && row.manufacturerName
        ? { id: row.manufacturerId, name: row.manufacturerName }
        : null,
    supplier:
      row.supplierId && row.supplierName
        ? { id: row.supplierId, name: row.supplierName }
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
        hasStock: query.hasStock,
        kind: query.kind,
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
   * Logs ONE physical bag into inventory — the whole intake flow.
   *
   * Manufacturer and supplier are resolved from a pick OR a typed name inside
   * the same transaction, so a bag never lands referencing a party that failed
   * to be created. The minted code is what gets printed and taped to the bag,
   * which is why it is returned rather than just the id.
   */
  async create(
    input: CreateComponentBatchBody,
    user: AuthUser,
  ): Promise<ComponentBatchResponse> {
    const arrivalDate = input.arrivalDate ?? new Date();
    const departureDate = input.departureDate ?? null;

    const batchId = await withSerializableTx(async (tx) => {
      const manufacturerId = input.manufacturer
        ? await manufacturersService.resolveRef(input.manufacturer, tx)
        : null;
      const supplierId = input.supplier
        ? await suppliersService.resolveRef(input.supplier, tx)
        : null;

      const code = await issueCode(tx, CODE_PREFIX.COMPONENT_BATCH);

      const created = await tx.componentBatch.create({
        data: {
          code,
          componentId: input.componentId,
          manufacturerId,
          supplierId,
          qtyReceived: input.qty,
          qtyRemaining: input.qty,
          lotRef: input.lotRef ?? null,
          departureDate,
          arrivalDate,
          unitCost: input.unitCost ?? null,
          currency: input.currency ?? null,
          note: input.note ?? null,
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
            type: 'RECEIPT' as const,
            createdById: user.id,
          },
        ],
        tx,
      );

      return created.id;
    });

    return this.getById(batchId);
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
      // A roll-over is built by, and belongs to, the run that bridged with it:
      // it holds exactly one unit's worth and is consumed whole. Letting
      // another run pick it would allocate the same pieces twice and leave the
      // first run stranded on a bag that silently emptied underneath it.
      if (batch.kind === 'ROLL_OVER') {
        throw new ConflictError(
          'BATCH_IS_ROLL_OVER',
          `${batch.code} is a roll-over bag, used whole by the run that created it and not selectable on its own`,
        );
      }
      if (batch.qtyRemaining <= 0) {
        throw new ConflictError('BATCH_EXHAUSTED', `Batch ${batch.code} is empty`);
      }
    }
  },
};
