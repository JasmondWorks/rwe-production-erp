import { NotFoundError } from '../../shared/errors/index.js';
import { manufacturersService } from '../manufacturers/manufacturers.service.js';
import { suppliersService } from '../suppliers/suppliers.service.js';

import type {
  ComponentBatchTraceResponse,
  PartyTraceResponse,
  SubBatchTraceResponse,
} from '@erp/contracts/modules/trace/dtos/index';
import { traceRepository, type BagOriginRow } from './trace.repository.js';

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
    manufacturer:
      row.manufacturerId && row.manufacturerName
        ? { id: row.manufacturerId, name: row.manufacturerName }
        : null,
    supplier:
      row.supplierId && row.supplierName
        ? { id: row.supplierId, name: row.supplierName }
        : null,
    lotRef: row.lotRef,
    departureDate: row.departureDate?.toISOString() ?? null,
    arrivalDate: row.arrivalDate.toISOString(),
  };
}

export const traceService = {
  /** Backward from one printed unit ID: exactly what went into it. */
  async subBatch(code: string): Promise<SubBatchTraceResponse> {
    const head = await traceRepository.subBatchHead(code);
    if (!head) throw new NotFoundError('NOT_FOUND', `No sub-batch with code ${code}`);

    const consumption = await traceRepository.consumptionForSubBatch(head.id);

    // A roll-over bridge has no maker of its own, so resolve what it was built
    // from. Only fetched when one is actually present.
    const parts = await traceRepository.partsOfRollOver(
      consumption.map((row) => row.componentBatchId),
    );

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
        closedBy: { id: head.closedById, name: head.closedByName },
        closedAt: head.closedAt.toISOString(),
      },
      consumption: consumption.map((row) => ({
        ...toBagOrigin(row),
        qtyConsumed: row.qtyConsumed,
        rollOverParts: parts
          .filter((part) => part.rollOverId === row.componentBatchId)
          .map((part) => ({
            componentBatchId: part.componentBatchId,
            batchCode: part.batchCode,
            manufacturer: part.manufacturer,
            supplier: part.supplier,
            lotRef: part.lotRef,
            qty: part.qty,
          })),
      })),
    };
  },

  /**
   * The recall query. Start from a bag and find every unit block containing
   * it — read from recorded rows, never inferred from allocation order, which
   * is the whole reason bags are chosen explicitly.
   */
  async componentBatch(code: string): Promise<ComponentBatchTraceResponse> {
    const bag = await traceRepository.bagByCode(code);
    if (!bag) throw new NotFoundError('NOT_FOUND', `No component batch with code ${code}`);

    const [subBatches, bridges] = await Promise.all([
      traceRepository.subBatchesForBag(bag.componentBatchId),
      traceRepository.rollOverBridgesFor(bag.componentBatchId),
    ]);

    return {
      bag: {
        ...toBagOrigin(bag),
        qtyReceived: bag.qtyReceived,
        qtyRemaining: bag.qtyRemaining,
        qtyConsumed: bag.qtyReceived - bag.qtyRemaining,
      },
      rollOverBridges: bridges.map((bridge) => ({
        componentBatchId: bridge.rollOverId,
        batchCode: bridge.rollOverCode,
        qty: bridge.qty,
      })),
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
      })),
      affectedUnits: subBatches.reduce((total, subBatch) => total + subBatch.goodQty, 0),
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
    };
  },
};
