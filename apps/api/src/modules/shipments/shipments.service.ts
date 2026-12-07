import { withSerializableTx } from '../../shared/db/transaction.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode } from '../../shared/utils/codes.js';
import type { AuthUser } from '../../types/express.js';
import { distributorsService } from '../distributors/distributors.service.js';

import type {
  CreateShipmentBody,
  FinishedStockQuery,
  FinishedStockRow,
  ListShipmentsQuery,
  ShipmentDetailResponse,
  ShipmentResponse,
} from '@erp/contracts/modules/shipments/dtos/index';
import { shipmentsRepository, type ShipmentRow } from './shipments.repository.js';

function toShipmentResponse(row: ShipmentRow): ShipmentResponse {
  return {
    id: row.id,
    code: row.code,
    distributor: { id: row.distributorId, name: row.distributorName },
    shippedAt: row.shippedAt.toISOString(),
    reference: row.reference,
    note: row.note,
    lineCount: row.lineCount,
    totalQty: row.totalQty,
    createdBy: { id: row.createdById, name: row.createdByName },
    createdAt: row.createdAt.toISOString(),
  };
}

export const shipmentsService = {
  async list(
    query: ListShipmentsQuery,
  ): Promise<{ shipments: ShipmentResponse[]; meta: PageMeta }> {
    const { rows, total } = await shipmentsRepository.listRows(
      {
        distributorId: query.distributorId,
        subBatchId: query.subBatchId,
        q: query.q,
        from: query.from,
        to: query.to,
      },
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      shipments: rows.map(toShipmentResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getDetail(id: string): Promise<ShipmentDetailResponse> {
    const row = await shipmentsRepository.findRowById(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such shipment');

    const lines = await shipmentsRepository.lines(id);

    return {
      ...toShipmentResponse(row),
      lines: lines.map((line) => ({
        id: line.id,
        subBatchId: line.subBatchId,
        subBatchCode: line.subBatchCode,
        product: { id: line.productId, sku: line.productSku, name: line.productName },
        qty: line.qty,
      })),
    };
  },

  /**
   * Ships finished units out of named sub-batches.
   *
   * No check on the production run's status: a sub-batch IS complete the moment
   * it is closed, so units from a run still in progress are real finished goods
   * and shippable. What is checked is the sub-batch's own remaining quantity,
   * derived from the ledger under a lock.
   */
  async create(
    input: CreateShipmentBody,
    user: AuthUser,
  ): Promise<ShipmentDetailResponse> {
    await distributorsService.assertUsable(input.distributorId);

    const shippedAt = input.shippedAt ?? new Date();

    const shipmentId = await withSerializableTx(async (tx) => {
      const finished = await shipmentsRepository.lockFinished(
        input.lines.map((line) => line.subBatchId),
        tx,
      );

      const shortfalls = input.lines.flatMap((line) => {
        const stock = finished.get(line.subBatchId);
        if (!stock) {
          return [{ message: `No such sub-batch: ${line.subBatchId}`, path: line.subBatchId }];
        }
        if (stock.remaining < line.qty) {
          return [
            {
              message:
                `${stock.code}: ${stock.remaining} unit(s) available, ` +
                `cannot ship ${line.qty}`,
              path: line.subBatchId,
            },
          ];
        }
        return [];
      });

      if (shortfalls.length > 0) {
        throw new ConflictError(
          'INSUFFICIENT_FINISHED_STOCK',
          'Some sub-batches do not hold enough finished units',
          shortfalls,
        );
      }

      const code = await issueCode(tx, CODE_PREFIX.SHIPMENT);

      const shipment = await shipmentsRepository.insertShipment(
        {
          code,
          distributorId: input.distributorId,
          shippedAt,
          reference: input.reference ?? null,
          note: input.note ?? null,
          createdById: user.id,
        },
        tx,
      );

      for (const line of input.lines) {
        // Guaranteed present — the shortfall pass above would have thrown.
        const stock = finished.get(line.subBatchId)!;

        const shipmentLine = await shipmentsRepository.insertLine(
          { shipmentId: shipment.id, subBatchId: line.subBatchId, qty: line.qty },
          tx,
        );

        // Negative in the finished ledger, linked back to the line that caused
        // it so the movement is explicable from either direction.
        await shipmentsRepository.insertFinishedMovement(
          {
            productId: stock.productId,
            subBatchId: line.subBatchId,
            qty: -line.qty,
            type: 'SHIPMENT',
            shipmentLineId: shipmentLine.id,
            createdById: user.id,
          },
          tx,
        );
      }

      return shipment.id;
    });

    return this.getDetail(shipmentId);
  },

  async finishedStock(
    query: FinishedStockQuery,
  ): Promise<{ rows: FinishedStockRow[]; meta: PageMeta }> {
    const { rows, total } = await shipmentsRepository.finishedStock(
      { productId: query.productId, availableOnly: query.availableOnly },
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      rows: rows.map((row) => ({
        subBatchId: row.subBatchId,
        subBatchCode: row.subBatchCode,
        runCode: row.runCode,
        product: { id: row.productId, sku: row.productSku, name: row.productName },
        goodQty: row.goodQty,
        shippedQty: row.shippedQty,
        remaining: row.remaining,
        closedAt: row.closedAt.toISOString(),
      })),
      meta: pageMeta(query.page, query.limit, total),
    };
  },
};
