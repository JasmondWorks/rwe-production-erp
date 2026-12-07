import { withSerializableTx } from '../../shared/db/transaction.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode } from '../../shared/utils/codes.js';
import type { AuthUser } from '../../types/express.js';
import { componentBatchesService } from '../component-batches/component-batches.service.js';
import { componentsService } from '../components/components.service.js';
import { manufacturersService } from '../manufacturers/manufacturers.service.js';
import { suppliersService } from '../suppliers/suppliers.service.js';

import { deliveriesRepository, type DeliveryRow } from './deliveries.repository.js';
import type {
  CreateDeliveryBody,
  DeliveryDetailResponse,
  DeliveryResponse,
  ListDeliveriesQuery,
} from '@erp/contracts/modules/deliveries/dtos/index';

function toDeliveryResponse(row: DeliveryRow): DeliveryResponse {
  return {
    id: row.id,
    code: row.code,
    supplier: { id: row.supplierId, name: row.supplierName },
    reference: row.reference,
    departureDate: row.departureDate?.toISOString() ?? null,
    arrivalDate: row.arrivalDate.toISOString(),
    note: row.note,
    batchCount: row.batchCount,
    totalQty: row.totalQty,
    createdBy: { id: row.createdById, name: row.createdByName },
    createdAt: row.createdAt.toISOString(),
  };
}

export const deliveriesService = {
  async list(
    query: ListDeliveriesQuery,
  ): Promise<{ deliveries: DeliveryResponse[]; meta: PageMeta }> {
    const { rows, total } = await deliveriesRepository.listRows(
      { supplierId: query.supplierId, q: query.q, from: query.from, to: query.to },
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      deliveries: rows.map(toDeliveryResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getDetail(id: string): Promise<DeliveryDetailResponse> {
    const row = await deliveriesRepository.findRowById(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such delivery');

    const { batches } = await componentBatchesService.list({
      deliveryId: id,
      page: 1,
      limit: 200,
      sort: 'code',
      dir: 'asc',
    });

    return { ...toDeliveryResponse(row), batches };
  },

  /**
   * Records an arrival and every bag in it, atomically.
   *
   * Everything is validated BEFORE the transaction opens so a bad reference
   * costs nothing, then the delivery code, the bag codes, the bag rows and the
   * RECEIPT ledger entries are written together — a rollback also returns the
   * counters, so no code is burned on a failed save.
   */
  async create(input: CreateDeliveryBody, user: AuthUser): Promise<DeliveryDetailResponse> {
    await suppliersService.assertUsable(input.supplierId);

    // Deduplicated: a delivery legitimately carries several bags of the same
    // component, so the same id appearing twice is not an error here.
    const componentIds = [...new Set(input.batches.map((batch) => batch.componentId))];
    const manufacturerIds = [...new Set(input.batches.map((batch) => batch.manufacturerId))];

    await componentsService.assertAllUsable(componentIds);
    for (const manufacturerId of manufacturerIds) {
      await manufacturersService.assertUsable(manufacturerId);
    }

    const arrivalDate = input.arrivalDate ?? new Date();
    const departureDate = input.departureDate ?? null;

    const deliveryId = await withSerializableTx(async (tx) => {
      const code = await issueCode(tx, CODE_PREFIX.DELIVERY);

      const delivery = await deliveriesRepository.insert(
        {
          code,
          supplierId: input.supplierId,
          reference: input.reference ?? null,
          departureDate,
          arrivalDate,
          note: input.note ?? null,
          createdById: user.id,
        },
        tx,
      );

      await componentBatchesService.createForDelivery(tx, {
        deliveryId: delivery.id,
        supplierId: input.supplierId,
        departureDate,
        arrivalDate,
        batches: input.batches,
        userId: user.id,
      });

      return delivery.id;
    });

    return this.getDetail(deliveryId);
  },
};
