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
import { simulate } from '../../shared/production/simulation.js';
import { CODE_PREFIX, issueCode, subBatchCode } from '../../shared/utils/codes.js';
import type { AuthUser } from '../../types/express.js';
import { componentBatchesRepository } from '../component-batches/component-batches.repository.js';
import { componentBatchesService } from '../component-batches/component-batches.service.js';
import { productsService } from '../products/products.service.js';

import type {
  CloseSubBatchBody,
  RollOverBody,
  SimulateProductionBody,
  SimulationResponse,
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
    isRollOver: row.kind === 'ROLL_OVER',
    // What a roll-over exists to absorb: pieces that cannot make a unit on
    // their own. Zero once the bag can still build, or once it is truly empty.
    strandedQty: row.qtyRemaining % row.qtyPerUnit,
  };
}

const toActiveSource = (row: SourceRow): ActiveSource => ({
  componentId: row.componentId,
  componentBatchId: row.componentBatchId,
  qtyRemaining: row.qtyRemaining,
  // A bridge can be drawn straight through into the bag behind it, so what
  // the run can still build counts both.
  ...(row.queuedNextBatchId
    ? {
        spillTo: {
          componentBatchId: row.queuedNextBatchId,
          qtyRemaining: row.queuedNextQtyRemaining ?? 0,
        },
      }
    : {}),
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

    const [snapshot, sources, awaitingReplacement, subBatchRows, consumption, rollOverParts] =
      await Promise.all([
        productionRepository.bomSnapshot(id),
        productionRepository.activeSources(id),
        productionRepository.sourcesAwaitingReplacement(id),
        productionRepository.subBatches(id),
        productionRepository.subBatchConsumption(id),
        productionRepository.rollOverPartsForRun(id),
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
          name: entry.name,
          value: entry.value,
          componentBatchId: entry.componentBatchId,
          batchCode: entry.batchCode,
          manufacturer: entry.manufacturer,
          qtyConsumed: entry.qtyConsumed,
          qtyDamaged: entry.qtyDamaged,
          // A roll-over bag has no maker of its own, so without its parts the
          // trace would stop at the bridge. Empty for an ordinary bag.
          rollOverParts: rollOverParts
            .filter((part) => part.rollOverId === entry.componentBatchId)
            .map((part) => ({
              componentBatchId: part.componentBatchId,
              batchCode: part.batchCode,
              manufacturer: part.manufacturer,
              lotRef: part.lotRef,
              qty: part.qty,
            })),
        })),
    }));

    return {
      ...toRunResponse(row),
      bomSnapshot: snapshot,
      activeSources: sources.map(toSourceView),
      maxUnitsNow: maxUnitsFor(bom, active),
      /**
       * Everything blocking the run, from both directions:
       *
       * - bags already superseded at close-out, whose component now has no
       *   source at all — these have LEFT `activeSources`, so reading only
       *   that list reported nothing to swap and hid the swap action entirely;
       * - bags still active but holding less than one unit needs. Spent is not
       *   the same as empty: 2 of a 6-per-unit part builds nothing.
       */
      exhaustedSources: [
        ...awaitingReplacement,
        ...sources.filter((source) => source.qtyRemaining < source.qtyPerUnit),
      ].map(toSourceView),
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

      // Damage can only be recorded against a component this run actually
      // draws, because the bag it comes out of is the run's own selection.
      const damaged = input.damagedComponents ?? [];
      const bomComponentIds = new Set(bom.map((line) => line.componentId));
      const unknownDamaged = damaged.filter(
        (entry) => !bomComponentIds.has(entry.componentId),
      );
      if (unknownDamaged.length > 0) {
        const bySku = new Map(snapshot.map((line) => [line.componentId, line.sku]));
        throw new ConflictError(
          'SOURCE_NOT_ON_BOM',
          `${unknownDamaged.length} damaged component(s) are not on this run's BOM`,
          unknownDamaged.map((entry) => ({
            message: `${bySku.get(entry.componentId) ?? entry.componentId} is not a component of this product`,
            path: entry.componentId,
          })),
        );
      }

      // Lock the bags in a fixed order so two runs competing for the same bags
      // cannot deadlock. The bags queued behind a bridge are locked too: this
      // close-out may draw straight through into them.
      const locked = await componentBatchesRepository.lockByIds(
        [
          ...sourceRows.map((row) => row.componentBatchId),
          ...sourceRows
            .map((row) => row.queuedNextBatchId)
            .filter((id): id is string => id !== null),
        ],
        tx,
      );
      const lockedById = new Map(locked.map((row) => [row.id, row.qtyRemaining]));

      // Re-read remaining under the lock: another run may have drawn since the
      // detail view was rendered.
      const active: ActiveSource[] = sourceRows.map((row) => ({
        componentId: row.componentId,
        componentBatchId: row.componentBatchId,
        qtyRemaining: lockedById.get(row.componentBatchId) ?? 0,
        ...(row.queuedNextBatchId
          ? {
              spillTo: {
                componentBatchId: row.queuedNextBatchId,
                qtyRemaining: lockedById.get(row.queuedNextBatchId) ?? 0,
              },
            }
          : {}),
      }));
      const shortfalls = shortfallsFor(bom, active, units, damaged);

      if (shortfalls.length > 0) {
        const byComponent = new Map(snapshot.map((line) => [line.componentId, line]));
        const byBatch = new Map(sourceRows.map((row) => [row.componentId, row]));
        throw new ConflictError(
          'INSUFFICIENT_BATCH_STOCK',
          `The selected batches cannot cover ${units} unit(s) plus the damage recorded. ` +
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

      const draws = drawsFor(bom, active, units, damaged);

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

      // Two kinds of movement out of the same bags: what became units, and
      // what was written off. Keeping them apart is what lets a damage rate be
      // read off the ledger per component.
      await componentBatchesRepository.insertMovements(
        [
          ...draws
            .filter((draw) => draw.qtyForUnits > 0)
            .map((draw) => ({
              componentId: draw.componentId,
              componentBatchId: draw.componentBatchId,
              qty: -draw.qtyForUnits,
              type: 'PRODUCTION_USE' as const,
              subBatchId: subBatch.id,
              createdById: user.id,
            })),
          ...draws
            .filter((draw) => draw.qtyDamaged > 0)
            .map((draw) => ({
              componentId: draw.componentId,
              componentBatchId: draw.componentBatchId,
              qty: -draw.qtyDamaged,
              type: 'ADJUSTMENT' as const,
              reason: 'DAMAGED' as const,
              subBatchId: subBatch.id,
              note: `Damaged during ${code}`,
              createdById: user.id,
            })),
        ],
        tx,
      );

      // The immutable snapshot a recall query reads.
      await productionRepository.insertSubBatchSources(
        draws.map((draw) => ({
          subBatchId: subBatch.id,
          componentId: draw.componentId,
          componentBatchId: draw.componentBatchId,
          qtyConsumed: draw.qtyForUnits,
          qtyDamaged: draw.qtyDamaged,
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
      const emptied = exhaustedAfter(bom, active, draws);
      if (emptied.length > 0) {
        const emptiedComponentIds = emptied.map((source) => source.componentId);

        // Read the queued bags BEFORE superseding: supersedeSources is what
        // clears these rows from the active set, and afterwards there is
        // nothing left to read the queue from.
        const queued = await productionRepository.queuedNextFor(
          runId,
          emptiedComponentIds,
          tx,
        );

        await productionRepository.supersedeSources(runId, emptiedComponentIds, tx);

        // A roll-over is consumed whole by this one sub-batch, so the run
        // moves straight onto the bag that topped it up. Without this the run
        // would sit on a spent bridge waiting for a swap the operator already
        // decided on when they rolled over.
        if (queued.length > 0) {
          await productionRepository.insertSources(
            queued.map((row) => ({
              batchId: runId,
              componentId: row.componentId,
              componentBatchId: row.queuedNextBatchId!,
            })),
            tx,
          );
        }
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

  /**
   * Bridges a bag change so the tail is not stranded.
   *
   * The bag in force holds something, but less than one unit needs. Rather
   * than leave those pieces on the shelf forever — which is what happens when
   * a run simply swaps to a fresh bag — they are combined with a top-up from
   * the replacement into a small bag holding EXACTLY one unit's worth.
   *
   * That bag then feeds exactly one unit, so the tail's pieces end up in one
   * identifiable unit instead of being smeared across a whole sub-batch. A
   * recall on the old bag implicates that single unit and nothing else.
   *
   * The replacement is queued on the roll-over source, so closing out the one
   * unit moves the run onto it automatically. Two manual swaps for one bag
   * change would be an invitation to leave a run stranded on an empty bridge.
   */
  async rollOver(
    runId: string,
    input: RollOverBody,
    user: AuthUser,
  ): Promise<ProductionDetailResponse> {
    await withSerializableTx(async (tx) => {
      const run = await productionRepository.lockById(runId, tx);
      if (!run) throw new NotFoundError('NOT_FOUND', 'No such production run');
      if (run.status !== 'IN_PROGRESS') {
        throw new ConflictError(
          'RUN_NOT_IN_PROGRESS',
          `This run is ${run.status.toLowerCase()} and cannot roll a batch over`,
        );
      }

      const snapshot = await productionRepository.bomSnapshot(runId, tx);
      const line = snapshot.find((item) => item.componentId === input.componentId);
      if (!line) {
        throw new ConflictError(
          'SOURCE_NOT_ON_BOM',
          'That component is not on this run\'s BOM',
        );
      }

      // The spent bag may be in either list. Closing a sub-batch supersedes a
      // bag the moment it can no longer build, so by the time anyone rolls
      // over it has usually LEFT the active set — looking only there would
      // reject exactly the case this exists for.
      const [activeRows, awaitingRows] = await Promise.all([
        productionRepository.activeSources(runId, tx),
        productionRepository.sourcesAwaitingReplacement(runId, tx),
      ]);
      const current =
        activeRows.find((row) => row.componentId === input.componentId) ??
        awaitingRows.find((row) => row.componentId === input.componentId);
      if (!current) {
        throw new ConflictError(
          'NO_ACTIVE_BATCH',
          'That component has no bag on this run to roll over from',
        );
      }
      if (current.kind === 'ROLL_OVER') {
        throw new ConflictError(
          'ALREADY_ROLLED_OVER',
          'The bag in force is already a roll-over. Close it out before rolling over again.',
        );
      }
      if (current.componentBatchId === input.replacementBatchId) {
        throw new ConflictError(
          'SAME_BATCH',
          'The replacement must be a different bag from the one running out',
        );
      }

      // Lock both bags in id order, as every other path does, so two runs
      // competing for the same replacement cannot deadlock.
      const locked = await componentBatchesRepository.lockByIds(
        [current.componentBatchId, input.replacementBatchId],
        tx,
      );
      const byId = new Map(locked.map((row) => [row.id, row]));
      const tailRow = byId.get(current.componentBatchId);
      const replacementRow = byId.get(input.replacementBatchId);

      if (!replacementRow) {
        throw new NotFoundError('BATCH_NOT_FOUND', 'No such replacement batch');
      }
      if (replacementRow.componentId !== input.componentId) {
        throw new ConflictError(
          'BATCH_COMPONENT_MISMATCH',
          'The replacement bag holds a different component',
        );
      }

      const tail = tailRow?.qtyRemaining ?? 0;
      if (tail === 0) {
        throw new ConflictError(
          'NOTHING_TO_ROLL_OVER',
          'That bag is empty — swap the replacement in directly, there is no tail to carry',
        );
      }
      if (tail >= line.qtyPerUnit) {
        throw new ConflictError(
          'BATCH_NOT_SPENT',
          `That bag still holds ${tail}, enough for another unit. Close out the units it covers first.`,
        );
      }

      const topUp = line.qtyPerUnit - tail;
      if (replacementRow.qtyRemaining < topUp) {
        throw new ConflictError(
          'INSUFFICIENT_BATCH_STOCK',
          `The replacement holds ${replacementRow.qtyRemaining}, and ${topUp} is needed to complete one unit`,
        );
      }

      // Both parents give up their pieces; the bridge receives exactly one
      // unit's worth. Stock is conserved, and the ledger says so.
      await componentBatchesRepository.drawDown(current.componentBatchId, tail, tx);
      await componentBatchesRepository.drawDown(input.replacementBatchId, topUp, tx);

      const code = await issueCode(tx, CODE_PREFIX.ROLL_OVER);
      const rollOver = await componentBatchesRepository.insertRollOver(
        {
          code,
          componentId: input.componentId,
          // No single maker or seller: the parts rows carry that truth, and
          // inventing one here would be a lie printed on a label.
          qtyReceived: line.qtyPerUnit,
          qtyRemaining: line.qtyPerUnit,
          arrivalDate: new Date(),
          note: `Rolled over from ${current.batchCode} (${tail}) topped up from the replacement (${topUp})`,
          createdById: user.id,
        },
        tx,
      );

      await componentBatchesRepository.insertParts(
        [
          { rollOverId: rollOver.id, sourceBatchId: current.componentBatchId, qty: tail },
          { rollOverId: rollOver.id, sourceBatchId: input.replacementBatchId, qty: topUp },
        ],
        tx,
      );

      await componentBatchesRepository.insertMovements(
        [
          {
            componentId: input.componentId,
            componentBatchId: current.componentBatchId,
            qty: -tail,
            type: 'ROLL_OVER' as const,
            note: `Tail rolled into ${code}`,
            createdById: user.id,
          },
          {
            componentId: input.componentId,
            componentBatchId: input.replacementBatchId,
            qty: -topUp,
            type: 'ROLL_OVER' as const,
            note: `Topped up ${code}`,
            createdById: user.id,
          },
          {
            componentId: input.componentId,
            componentBatchId: rollOver.id,
            qty: line.qtyPerUnit,
            type: 'ROLL_OVER' as const,
            note: `Built from ${current.batchCode} and the replacement`,
            createdById: user.id,
          },
        ],
        tx,
      );

      // Supersede before inserting: the partial unique index allows exactly
      // one active bag per component.
      await productionRepository.supersedeSources(runId, [input.componentId], tx);
      await productionRepository.insertSources(
        [
          {
            batchId: runId,
            componentId: input.componentId,
            componentBatchId: rollOver.id,
            queuedNextBatchId: input.replacementBatchId,
          },
        ],
        tx,
      );
    });

    return this.getDetail(runId);
  },

  /**
   * A what-if across several products at once: can the shelf cover the lot?
   *
   * Read-only, and deliberately NOT a per-product calculation repeated. The
   * question that matters is competition — a component feeding three products
   * in the plan has one pool of stock, and three independently-cheerful
   * answers would add up to a plan that cannot be built.
   */
  async simulate(input: SimulateProductionBody): Promise<SimulationResponse> {
    const productIds = input.items.map((item) => item.productId);

    const [bomRows, stockRows, products] = await Promise.all([
      productionRepository.bomsForProducts(productIds),
      productionRepository.shelfStock(),
      productionRepository.productNames(productIds),
    ]);

    const known = new Set(products.map((product) => product.id));
    const missing = productIds.filter((productId) => !known.has(productId));
    if (missing.length > 0) {
      throw new NotFoundError('NOT_FOUND', `${missing.length} product(s) do not exist`);
    }

    const boms = productIds.map((productId) => ({
      productId,
      lines: bomRows
        .filter((row) => row.productId === productId)
        .map((row) => ({ componentId: row.componentId, qtyPerUnit: row.qtyPerUnit })),
    }));

    const stock = stockRows.map((row) => ({
      componentId: row.componentId,
      onHand: row.onHand,
      bagSizes: row.bagSizes,
    }));

    const result = simulate(
      input.items.map((item) => ({ productId: item.productId, qty: item.qty })),
      boms,
      stock,
    );

    const componentNames = await productionRepository.componentNames(
      result.demand.map((entry) => entry.componentId),
    );
    const nameById = new Map(componentNames.map((row) => [row.id, row]));
    const activeById = new Map(stockRows.map((row) => [row.componentId, row.onActiveRuns]));
    const productById = new Map(products.map((product) => [product.id, product]));

    const decorate = (entry: (typeof result.demand)[number]) => {
      const component = nameById.get(entry.componentId);
      return {
        ...entry,
        sku: component?.sku ?? entry.componentId,
        name: component?.name ?? 'Unknown component',
        value: component?.value ?? null,
        unit: component?.unit ?? 'pcs',
        onActiveRuns: activeById.get(entry.componentId) ?? 0,
      };
    };

    const demand = result.demand.map(decorate);

    return {
      feasible: result.feasible,
      shortfalls: result.shortfalls.map(decorate),
      demand,
      products: result.products.map((product) => {
        const named = productById.get(product.productId);
        return {
          productId: product.productId,
          sku: named?.sku ?? product.productId,
          name: named?.name ?? 'Unknown product',
          qtyRequested: product.qtyRequested,
          qtyIfAlone: product.qtyIfAlone,
          hasBom: (boms.find((bom) => bom.productId === product.productId)?.lines.length ?? 0) > 0,
        };
      }),
      maxWholePlanRepeats: result.maxWholePlanRepeats,
      hasActiveRunOverlap: demand.some((entry) => entry.onActiveRuns > 0),
    };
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
