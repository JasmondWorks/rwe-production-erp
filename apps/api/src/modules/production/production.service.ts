import { withSerializableTx } from '../../shared/db/transaction.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import {
  drawsFor,
  exhaustedAfter,
  maxUnitsFor,
  missingSources,
  shortfallsFor,
  type ActiveSource,
  type BomLine,
} from '../../shared/production/allocation.js';
import { CODE_PREFIX, issueCode, subBatchCode } from '../../shared/utils/codes.js';
import type { AuthUser } from '../../types/express.js';
import { componentBatchesRepository } from '../component-batches/component-batches.repository.js';
import { componentBatchesService } from '../component-batches/component-batches.service.js';
import { productsService } from '../products/products.service.js';

import type {
  CloseSubBatchBody,
  ListProductionQuery,
  ProductionDetailResponse,
  ProductionResponse,
  SourceView,
  StartProductionBody,
  SubBatchResponse,
  SwapSourcesBody,
} from '@erp/contracts/modules/production/dtos/index';
import {
  productionRepository,
  type ProductionRow,
  type SourceRow,
} from './production.repository.js';

function toRunResponse(row: ProductionRow): ProductionResponse {
  return {
    id: row.id,
    code: row.code,
    status: row.status,
    product: { id: row.productId, sku: row.productSku, name: row.productName },
    plannedQty: row.plannedQty,
    note: row.note,
    goodQtyTotal: row.goodQtyTotal,
    scrapQtyTotal: row.scrapQtyTotal,
    subBatchCount: row.subBatchCount,
    createdBy: { id: row.createdById, name: row.createdByName },
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt?.toISOString() ?? null,
    endedAt: row.endedAt?.toISOString() ?? null,
    cancelledAt: row.cancelledAt?.toISOString() ?? null,
  };
}

function toSourceView(row: SourceRow): SourceView {
  return {
    componentId: row.componentId,
    sku: row.sku,
    name: row.name,
    value: row.value,
    qtyPerUnit: row.qtyPerUnit,
    componentBatchId: row.componentBatchId,
    batchCode: row.batchCode,
    manufacturer: row.manufacturer,
    lotRef: row.lotRef,
    qtyRemaining: row.qtyRemaining,
    unitsAvailable: Math.floor(row.qtyRemaining / row.qtyPerUnit),
  };
}

const toActiveSource = (row: SourceRow): ActiveSource => ({
  componentId: row.componentId,
  componentBatchId: row.componentBatchId,
  qtyRemaining: row.qtyRemaining,
});

const toBomLine = (row: { componentId: string; qtyPerUnit: number }): BomLine => ({
  componentId: row.componentId,
  qtyPerUnit: row.qtyPerUnit,
});

export const productionService = {
  async list(
    query: ListProductionQuery,
  ): Promise<{ runs: ProductionResponse[]; meta: PageMeta }> {
    const { rows, total } = await productionRepository.listRows(
      {
        status: query.status,
        productId: query.productId,
        q: query.q,
        from: query.from,
        to: query.to,
      },
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      runs: rows.map(toRunResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getDetail(id: string): Promise<ProductionDetailResponse> {
    const row = await productionRepository.findRowById(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such production run');

    const [snapshot, sources, subBatchRows, consumption] = await Promise.all([
      productionRepository.bomSnapshot(id),
      productionRepository.activeSources(id),
      productionRepository.subBatches(id),
      productionRepository.subBatchConsumption(id),
    ]);

    const bom = snapshot.map(toBomLine);
    const active = sources.map(toActiveSource);

    const subBatches: SubBatchResponse[] = subBatchRows.map((subBatch) => ({
      id: subBatch.id,
      code: subBatch.code,
      sequence: subBatch.sequence,
      goodQty: subBatch.goodQty,
      scrapQty: subBatch.scrapQty,
      note: subBatch.note,
      closedBy: { id: subBatch.closedBy.id, name: subBatch.closedBy.name },
      closedAt: subBatch.closedAt.toISOString(),
      consumption: consumption
        .filter((entry) => entry.subBatchId === subBatch.id)
        .map((entry) => ({
          componentId: entry.componentId,
          sku: entry.sku,
          componentBatchId: entry.componentBatchId,
          batchCode: entry.batchCode,
          manufacturer: entry.manufacturer,
          qtyConsumed: entry.qtyConsumed,
        })),
    }));

    return {
      ...toRunResponse(row),
      bomSnapshot: snapshot,
      activeSources: sources.map(toSourceView),
      maxUnitsNow: maxUnitsFor(bom, active),
      exhaustedSources: sources
        .filter((source) => source.qtyRemaining === 0)
        .map(toSourceView),
      subBatches,
    };
  },

  /**
   * Starts a run against an explicitly chosen bag per component.
   *
   * The BOM is snapshotted so later edits cannot alter a run in flight, and
   * every component on it must have a bag — a run with an unsourced component
   * cannot produce anything, so accepting one would only defer the failure.
   */
  async start(
    input: StartProductionBody,
    user: AuthUser,
  ): Promise<ProductionDetailResponse> {
    const { product, bom } = await productsService.assertBuildable(input.productId);

    const bomLines = bom.map(toBomLine);
    const selectedIds = input.sources.map((source) => source.componentId);
    const unknown = selectedIds.filter(
      (componentId) => !bomLines.some((line) => line.componentId === componentId),
    );
    if (unknown.length > 0) {
      throw new ConflictError(
        'SOURCE_NOT_ON_BOM',
        `${unknown.length} selected component(s) are not on this product's BOM`,
      );
    }

    const missing = missingSources(
      bomLines,
      input.sources.map((source) => ({ ...source, qtyRemaining: 1 })),
    );
    if (missing.length > 0) {
      const skus = bom
        .filter((line) => missing.includes(line.componentId))
        .map((line) => line.sku);
      throw new ConflictError(
        'SOURCES_INCOMPLETE',
        `Select a batch for every component. Missing: ${skus.join(', ')}`,
      );
    }

    await componentBatchesService.assertUsableSources(input.sources);

    const runId = await withSerializableTx(async (tx) => {
      const code = await issueCode(tx, CODE_PREFIX.PRODUCTION_BATCH);

      const run = await productionRepository.insertRun(
        {
          code,
          productId: product.id,
          status: 'IN_PROGRESS',
          plannedQty: input.plannedQty,
          note: input.note ?? null,
          createdById: user.id,
          startedAt: new Date(),
        },
        tx,
      );

      await productionRepository.insertBomSnapshot(
        bom.map((line) => ({
          batchId: run.id,
          componentId: line.componentId,
          qtyPerUnit: line.qtyPerUnit,
        })),
        tx,
      );

      await productionRepository.insertSources(
        input.sources.map((source) => ({
          batchId: run.id,
          componentId: source.componentId,
          componentBatchId: source.componentBatchId,
        })),
        tx,
      );

      return run.id;
    });

    return this.getDetail(runId);
  },

  /**
   * Closes out a sub-batch: mints ONE code for every unit in it, draws the
   * components from the bags in force, and snapshots which bag fed which
   * component so the link from unit to bag survives a later swap.
   *
   * Components for good + scrap are consumed — a scrapped board used its parts
   * too. Only good units enter finished stock.
   */
  async closeSubBatch(
    runId: string,
    input: CloseSubBatchBody,
    user: AuthUser,
  ): Promise<ProductionDetailResponse> {
    const units = input.goodQty + input.scrapQty;

    await withSerializableTx(async (tx) => {
      const run = await productionRepository.lockById(runId, tx);
      if (!run) throw new NotFoundError('NOT_FOUND', 'No such production run');
      if (run.status !== 'IN_PROGRESS') {
        throw new ConflictError(
          'RUN_NOT_IN_PROGRESS',
          `This run is ${run.status.toLowerCase()} and cannot take more output`,
        );
      }

      const snapshot = await productionRepository.bomSnapshot(runId, tx);
      const sourceRows = await productionRepository.activeSources(runId, tx);
      const bom = snapshot.map(toBomLine);

      // Lock the bags in a fixed order so two runs competing for the same bags
      // cannot deadlock.
      const locked = await componentBatchesRepository.lockByIds(
        sourceRows.map((row) => row.componentBatchId),
        tx,
      );
      const lockedById = new Map(locked.map((row) => [row.id, row.qtyRemaining]));

      // Re-read remaining under the lock: another run may have drawn since the
      // detail view was rendered.
      const active: ActiveSource[] = sourceRows.map((row) => ({
        componentId: row.componentId,
        componentBatchId: row.componentBatchId,
        qtyRemaining: lockedById.get(row.componentBatchId) ?? 0,
      }));

      const shortfalls = shortfallsFor(bom, active, units);
      if (shortfalls.length > 0) {
        const byComponent = new Map(snapshot.map((line) => [line.componentId, line]));
        const byBatch = new Map(sourceRows.map((row) => [row.componentId, row]));
        throw new ConflictError(
          'INSUFFICIENT_BATCH_STOCK',
          `The selected batches cannot cover ${units} unit(s). ` +
            `Close out at most ${maxUnitsFor(bom, active) ?? 0}, or swap a batch.`,
          shortfalls.map((shortfall) => ({
            message:
              `${byComponent.get(shortfall.componentId)?.sku ?? shortfall.componentId}: ` +
              `needs ${shortfall.required}, batch ` +
              `${byBatch.get(shortfall.componentId)?.batchCode ?? '(none)'} holds ` +
              `${shortfall.available} (short ${shortfall.missing})`,
            path: shortfall.componentId,
          })),
        );
      }

      const draws = drawsFor(bom, active, units);

      const sequence = await productionRepository.nextSubBatchSequence(runId, tx);
      const code = subBatchCode(run.code, sequence);

      const subBatch = await productionRepository.insertSubBatch(
        {
          code,
          batchId: runId,
          sequence,
          goodQty: input.goodQty,
          scrapQty: input.scrapQty,
          note: input.note ?? null,
          closedById: user.id,
        },
        tx,
      );

      // Guarded draw-down per bag, then the ledger entries.
      for (const draw of draws) {
        await componentBatchesRepository.drawDown(draw.componentBatchId, draw.qty, tx);
      }

      await componentBatchesRepository.insertMovements(
        draws.map((draw) => ({
          componentId: draw.componentId,
          componentBatchId: draw.componentBatchId,
          qty: -draw.qty,
          type: 'PRODUCTION_USE' as const,
          subBatchId: subBatch.id,
          createdById: user.id,
        })),
        tx,
      );

      // The immutable snapshot a recall query reads.
      await productionRepository.insertSubBatchSources(
        draws.map((draw) => ({
          subBatchId: subBatch.id,
          componentId: draw.componentId,
          componentBatchId: draw.componentBatchId,
          qtyConsumed: draw.qty,
        })),
        tx,
      );

      // Only good units become finished stock. A total loss is legitimate and
      // writes no finished movement at all.
      if (input.goodQty > 0) {
        await productionRepository.insertFinishedMovement(
          {
            productId: run.productId,
            subBatchId: subBatch.id,
            qty: input.goodQty,
            type: 'PRODUCTION_OUTPUT',
            createdById: user.id,
          },
          tx,
        );
      }

      // Supersede whatever ran dry, so the run cannot continue on an empty bag
      // and the next step is visibly a swap.
      const emptied = exhaustedAfter(active, draws);
      if (emptied.length > 0) {
        await productionRepository.supersedeSources(
          runId,
          emptied.map((source) => source.componentId),
          tx,
        );
      }

      if (input.endRun) {
        await productionRepository.setStatus(
          runId,
          { status: 'COMPLETED', endedAt: new Date() },
          tx,
        );
      }
    });

    return this.getDetail(runId);
  },

  /** Swaps fresh bags in for the components whose bags ran dry. */
  async swapSources(
    runId: string,
    input: SwapSourcesBody,
    _user: AuthUser,
  ): Promise<ProductionDetailResponse> {
    await componentBatchesService.assertUsableSources(input.sources);

    await withSerializableTx(async (tx) => {
      const run = await productionRepository.lockById(runId, tx);
      if (!run) throw new NotFoundError('NOT_FOUND', 'No such production run');
      if (run.status !== 'IN_PROGRESS') {
        throw new ConflictError(
          'RUN_NOT_IN_PROGRESS',
          `This run is ${run.status.toLowerCase()} and cannot change batches`,
        );
      }

      const snapshot = await productionRepository.bomSnapshot(runId, tx);
      const onBom = new Set(snapshot.map((line) => line.componentId));
      const stray = input.sources.filter((source) => !onBom.has(source.componentId));
      if (stray.length > 0) {
        throw new ConflictError(
          'SOURCE_NOT_ON_BOM',
          `${stray.length} replacement(s) are not on this run's BOM`,
        );
      }

      // Supersede first: the partial unique index allows exactly one active bag
      // per component, so inserting before superseding would be rejected.
      await productionRepository.supersedeSources(
        runId,
        input.sources.map((source) => source.componentId),
        tx,
      );

      await productionRepository.insertSources(
        input.sources.map((source) => ({
          batchId: runId,
          componentId: source.componentId,
          componentBatchId: source.componentBatchId,
        })),
        tx,
      );
    });

    return this.getDetail(runId);
  },

  /** Ends a run without further output. Any unsold output keeps its sub-batch. */
  async end(runId: string, _user: AuthUser): Promise<ProductionDetailResponse> {
    await withSerializableTx(async (tx) => {
      const run = await productionRepository.lockById(runId, tx);
      if (!run) throw new NotFoundError('NOT_FOUND', 'No such production run');
      if (run.status !== 'IN_PROGRESS') {
        throw new ConflictError('RUN_NOT_IN_PROGRESS', `This run is already ${run.status.toLowerCase()}`);
      }

      await productionRepository.setStatus(
        runId,
        { status: 'COMPLETED', endedAt: new Date() },
        tx,
      );
    });

    return this.getDetail(runId);
  },

  /** Cancels a run that produced nothing. */
  async cancel(runId: string, _user: AuthUser): Promise<ProductionDetailResponse> {
    await withSerializableTx(async (tx) => {
      const run = await productionRepository.lockById(runId, tx);
      if (!run) throw new NotFoundError('NOT_FOUND', 'No such production run');
      if (run.status !== 'IN_PROGRESS' && run.status !== 'DRAFT') {
        throw new ConflictError('RUN_NOT_IN_PROGRESS', `This run is already ${run.status.toLowerCase()}`);
      }

      const produced = await tx.productionSubBatch.count({ where: { batchId: runId } });
      if (produced > 0) {
        throw new ConflictError(
          'RUN_HAS_OUTPUT',
          `This run already has ${produced} closed sub-batch(es). End it instead of cancelling.`,
        );
      }

      await productionRepository.setStatus(
        runId,
        { status: 'CANCELLED', cancelledAt: new Date() },
        tx,
      );
    });

    return this.getDetail(runId);
  },
};
