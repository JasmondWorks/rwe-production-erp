import type { Prisma } from '@prisma/client';

import { withSerializableTx } from '../../shared/db/transaction.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode, issueCodes } from '../../shared/utils/codes.js';
import { componentsService } from '../components/components.service.js';
import { manufacturersService } from '../manufacturers/manufacturers.service.js';
import { storageService } from '../storage/storage.service.js';
import { suppliersService } from '../suppliers/suppliers.service.js';
import type { AuthUser } from '../../types/express.js';

import {
  componentBatchesRepository,
  type BatchRow,
} from './component-batches.repository.js';
import type {
  AdjustBatchBody,
  ComponentBatchResponse,
  ListComponentBatchesQuery,
  ReceivedShipmentResponse,
  ReceiveShipmentBody,
  UpdateComponentBatchBody,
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
    rack: row.rack,
    location: row.location,
    bin: row.bin,
    bags: row.bags,
    shipmentCode: row.shipmentCode,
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

  /** Looks a batch up by the code printed on its label. */
  async getByCode(code: string): Promise<ComponentBatchResponse> {
    const row = await componentBatchesRepository.findRowByCode(code);
    if (!row) throw new NotFoundError('NOT_FOUND', `No component batch with code ${code}`);
    return toBatchResponse(row);
  },

  /**
   * Receives one shipment into inventory — the whole intake flow.
   *
   * Every batch, bag and ledger row lands in one transaction, so a shipment
   * is never half logged. Supplier and manufacturers resolve from a pick OR a
   * typed name inside it, for the same reason. The batches come back with
   * their minted codes because those are what get printed.
   */
  async receive(
    input: ReceiveShipmentBody,
    user: AuthUser,
  ): Promise<ReceivedShipmentResponse> {
    await componentsService.assertAllUsable([
      ...new Set(input.batches.map((batch) => batch.componentId)),
    ]);

    const arrivalDate = input.arrivalDate ?? new Date();
    const departureDate = input.departureDate ?? null;

    const shipment = await withSerializableTx(async (tx) => {
      const supplierId = await suppliersService.resolveRef(input.supplier, tx);

      const created = await tx.receivedShipment.create({
        data: {
          code: await issueCode(tx, CODE_PREFIX.RECEIVED_SHIPMENT),
          supplierId,
          departureDate,
          arrivalDate,
          note: input.note ?? null,
          createdById: user.id,
        },
        select: { id: true, code: true },
      });

      const codes = await issueCodes(tx, CODE_PREFIX.COMPONENT_BATCH, input.batches.length);
      const receipts: Prisma.ComponentMovementCreateManyInput[] = [];

      for (const [index, entry] of input.batches.entries()) {
        const qty = entry.bags.reduce((sum, bag) => sum + bag, 0);

        const batch = await tx.componentBatch.create({
          data: {
            code: codes[index]!,
            componentId: entry.componentId,
            manufacturerId: await manufacturersService.resolveRef(entry.manufacturer, tx),
            supplierId,
            shipmentId: created.id,
            qtyReceived: qty,
            qtyRemaining: qty,
            lotRef: entry.lotRef ?? null,
            departureDate,
            arrivalDate,
            unitCost: entry.unitCost ?? null,
            currency: entry.currency ?? null,
            ...(await storageService.resolve('STORE', entry, tx)),
            note: entry.note ?? null,
            createdById: user.id,
            bags: {
              create: entry.bags.map((bag, at) => ({ sequence: at + 1, qty: bag })),
            },
          },
          select: { id: true },
        });

        receipts.push({
          componentId: entry.componentId,
          componentBatchId: batch.id,
          qty,
          type: 'RECEIPT',
          createdById: user.id,
        });
      }

      await componentBatchesRepository.insertMovements(receipts, tx);
      return created;
    });

    const rows = await componentBatchesRepository.findRowsByShipment(shipment.id);
    return { ...shipment, batches: rows.map(toBatchResponse) };
  },

  /** Moves a batch to another place in the store. Nothing else is editable. */
  async update(
    id: string,
    patch: UpdateComponentBatchBody,
  ): Promise<ComponentBatchResponse> {
    if (!(await componentBatchesRepository.findById(id))) {
      throw new NotFoundError('NOT_FOUND', 'No such component batch');
    }
    await componentBatchesRepository.setPlacement(
      id,
      await storageService.resolve('STORE', patch),
    );
    return this.getById(id);
  },

  /**
   * Adjusts stock for one batch.
   *
   * A DECREASE draws down the named batch. An INCREASE creates a NEW batch with its
   * own printed code rather than raising qtyReceived — "received" has to keep
   * meaning what actually arrived, and found stock is physically separate.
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

    // INCREASE: a new batch, inheriting the original's identity so the trace
    // still points at the right component and manufacturer.
    const newBatchId = await withSerializableTx(async (tx) => {
      const code = await issueCode(tx, CODE_PREFIX.COMPONENT_BATCH);

      const created = await tx.componentBatch.create({
        data: {
          code,
          componentId: existing.componentId,
          manufacturerId: existing.manufacturerId,
          supplierId: existing.supplierId,
          // Deliberately no shipment: nothing arrived.
          qtyReceived: input.qty,
          qtyRemaining: input.qty,
          lotRef: existing.lotRef,
          rackId: existing.rackId,
          locationId: existing.locationId,
          binId: existing.binId,
          bags: { create: [{ sequence: 1, qty: input.qty }] },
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

  /** Throws unless every named batch exists and belongs to the expected component. */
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
