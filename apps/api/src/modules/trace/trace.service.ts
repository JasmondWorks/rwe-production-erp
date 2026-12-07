import { NotFoundError } from '../../shared/errors/index.js';
import { manufacturersService } from '../manufacturers/manufacturers.service.js';
import { suppliersService } from '../suppliers/suppliers.service.js';

import type {
  ComponentBatchTraceResponse,
  PartyTraceResponse,
  SubBatchTraceResponse,
} from '@erp/contracts/modules/trace/dtos/index';
import {
  traceRepository,
  type BagOriginRow,
  type ShipmentDestinationRow,
} from './trace.repository.js';

function toBagOrigin(row: BagOriginRow) {
  return {
    componentBatchId: row.componentBatchId,
    batchCode: row.batchCode,
    component: {
      id: row.componentId,
      sku: row.componentSku,
      name: row.componentName,
      value: row.componentValue,
    },
    manufacturer: { id: row.manufacturerId, name: row.manufacturerName },
    supplier:
      row.supplierId && row.supplierName
        ? { id: row.supplierId, name: row.supplierName }
        : null,
    delivery:
      row.deliveryId && row.deliveryCode
        ? {
            id: row.deliveryId,
            code: row.deliveryCode,
            reference: row.deliveryReference,
          }
        : null,
    lotRef: row.lotRef,
    departureDate: row.departureDate?.toISOString() ?? null,
    arrivalDate: row.arrivalDate.toISOString(),
  };
}

const toDestination = (row: ShipmentDestinationRow) => ({
  shipmentId: row.shipmentId,
  shipmentCode: row.shipmentCode,
  shippedAt: row.shippedAt.toISOString(),
  reference: row.reference,
  distributor: { id: row.distributorId, name: row.distributorName },
  qty: row.qty,
});

/** Who received how many units, aggregated across shipments. */
function aggregateDistributors(
  rows: readonly ShipmentDestinationRow[],
): { id: string; name: string; unitsReceived: number }[] {
  const totals = new Map<string, { id: string; name: string; unitsReceived: number }>();

  for (const row of rows) {
    const existing = totals.get(row.distributorId);
    if (existing) existing.unitsReceived += row.qty;
    else {
      totals.set(row.distributorId, {
        id: row.distributorId,
        name: row.distributorName,
        unitsReceived: row.qty,
      });
    }
  }

  return [...totals.values()].sort((a, b) => b.unitsReceived - a.unitsReceived);
}

export const traceService = {
  /** Backward and forward from one printed unit ID. */
  async subBatch(code: string): Promise<SubBatchTraceResponse> {
    const head = await traceRepository.subBatchHead(code);
    if (!head) throw new NotFoundError('NOT_FOUND', `No sub-batch with code ${code}`);

    const [consumption, shipments] = await Promise.all([
      traceRepository.consumptionForSubBatch(head.id),
      traceRepository.shipmentsForSubBatches([head.id]),
    ]);

    return {
      subBatch: {
        id: head.id,
        code: head.code,
        sequence: head.sequence,
        runCode: head.runCode,
        runStatus: head.runStatus,
        product: { id: head.productId, sku: head.productSku, name: head.productName },
        goodQty: head.goodQty,
        scrapQty: head.scrapQty,
        shippedQty: head.shippedQty,
        remaining: head.remaining,
        closedBy: { id: head.closedById, name: head.closedByName },
        closedAt: head.closedAt.toISOString(),
      },
      consumption: consumption.map((row) => ({
        ...toBagOrigin(row),
        qtyConsumed: row.qtyConsumed,
      })),
      shipments: shipments.map(toDestination),
    };
  },

  /**
   * The recall query. Start from a bag, find every unit containing it and every
   * distributor that received one.
   *
   * `unshippedUnits` is what is still in your own hands — the part of a recall
   * you can act on without contacting anybody.
   */
  async componentBatch(code: string): Promise<ComponentBatchTraceResponse> {
    const bag = await traceRepository.bagByCode(code);
    if (!bag) throw new NotFoundError('NOT_FOUND', `No component batch with code ${code}`);

    const subBatches = await traceRepository.subBatchesForBag(bag.componentBatchId);
    const shipments = await traceRepository.shipmentsForSubBatches(
      subBatches.map((subBatch) => subBatch.subBatchId),
    );

    const shippedBySubBatch = new Map<string, number>();
    for (const shipment of shipments) {
      shippedBySubBatch.set(
        shipment.subBatchId,
        (shippedBySubBatch.get(shipment.subBatchId) ?? 0) + shipment.qty,
      );
    }

    return {
      bag: {
        ...toBagOrigin(bag),
        qtyReceived: bag.qtyReceived,
        qtyRemaining: bag.qtyRemaining,
        qtyConsumed: bag.qtyReceived - bag.qtyRemaining,
      },
      subBatches: subBatches.map((subBatch) => ({
        subBatchId: subBatch.subBatchId,
        subBatchCode: subBatch.subBatchCode,
        runCode: subBatch.runCode,
        product: {
          id: subBatch.productId,
          sku: subBatch.productSku,
          name: subBatch.productName,
        },
        goodQty: subBatch.goodQty,
        qtyConsumed: subBatch.qtyConsumed,
        closedAt: subBatch.closedAt.toISOString(),
        shipments: shipments
          .filter((shipment) => shipment.subBatchId === subBatch.subBatchId)
          .map(toDestination),
      })),
      affectedDistributors: aggregateDistributors(shipments),
      unshippedUnits: subBatches.reduce(
        (total, subBatch) =>
          total + Math.max(0, subBatch.goodQty - (shippedBySubBatch.get(subBatch.subBatchId) ?? 0)),
        0,
      ),
    };
  },

  /** A manufacturer's or supplier's whole footprint. */
  async party(kind: 'MANUFACTURER' | 'SUPPLIER', partyId: string): Promise<PartyTraceResponse> {
    const party =
      kind === 'MANUFACTURER'
        ? await manufacturersService.getById(partyId)
        : await suppliersService.getById(partyId);

    const bags = await traceRepository.bagsForParty(kind, partyId);
    const bagIds = bags.map((bag) => bag.componentBatchId);

    const links = await traceRepository.subBatchCodesForBags(bagIds);
    const shipments = await traceRepository.shipmentsForSubBatches([
      ...new Set(links.map((link) => link.subBatchId)),
    ]);

    const codesByBag = new Map<string, string[]>();
    for (const link of links) {
      const existing = codesByBag.get(link.componentBatchId);
      if (existing) existing.push(link.subBatchCode);
      else codesByBag.set(link.componentBatchId, [link.subBatchCode]);
    }

    return {
      party: { id: party.id, name: party.name, kind },
      batchCount: bags.length,
      qtyReceivedTotal: bags.reduce((total, bag) => total + bag.qtyReceived, 0),
      bags: bags.map((bag) => ({
        ...toBagOrigin(bag),
        qtyReceived: bag.qtyReceived,
        qtyRemaining: bag.qtyRemaining,
        subBatchCodes: codesByBag.get(bag.componentBatchId) ?? [],
      })),
      affectedDistributors: aggregateDistributors(shipments),
    };
  },
};
