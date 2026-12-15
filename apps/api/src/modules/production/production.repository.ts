import { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export interface ProductionRow {
  id: string;
  code: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  productId: string;
  productSku: string;
  productName: string;
  plannedQty: number;
  note: string | null;
  goodQtyTotal: number;
  scrapQtyTotal: number;
  subBatchCount: number;
  createdById: string;
  createdByName: string;
  createdAt: Date;
  startedAt: Date | null;
  endedAt: Date | null;
  cancelledAt: Date | null;
}

interface RawProductionRow
  extends Omit<ProductionRow, 'goodQtyTotal' | 'scrapQtyTotal' | 'subBatchCount'> {
  goodQtyTotal: bigint | number;
  scrapQtyTotal: bigint | number;
  subBatchCount: bigint | number;
}

/** A bag feeding the run, joined with everything a screen or label needs. */
export interface SourceRow {
  componentId: string;
  sku: string;
  name: string;
  value: string | null;
  qtyPerUnit: number;
  componentBatchId: string;
  batchCode: string;
  manufacturer: string | null;
  lotRef: string | null;
  qtyRemaining: number;
  kind: 'STANDARD' | 'ROLL_OVER';
  /** Set on a roll-over bridge: the bag the draw continues into. */
  queuedNextBatchId: string | null;
  queuedNextQtyRemaining: number | null;
}

const SELECT_RUN = Prisma.sql`
  SELECT
    b."id", b."code", b."status", b."productId",
    p."sku" AS "productSku", p."name" AS "productName",
    b."plannedQty", b."note",
    b."createdById", u."name" AS "createdByName",
    b."createdAt", b."startedAt", b."endedAt", b."cancelledAt",
    COALESCE(sb."goodQtyTotal", 0) AS "goodQtyTotal",
    COALESCE(sb."scrapQtyTotal", 0) AS "scrapQtyTotal",
    COALESCE(sb."subBatchCount", 0) AS "subBatchCount"
  FROM "ProductionBatch" b
  JOIN "Product" p ON p."id" = b."productId"
  JOIN "User" u ON u."id" = b."createdById"
  LEFT JOIN (
    SELECT "batchId",
           SUM("goodQty") AS "goodQtyTotal",
           SUM("scrapQty") AS "scrapQtyTotal",
           COUNT(*) AS "subBatchCount"
    FROM "ProductionSubBatch" GROUP BY "batchId"
  ) sb ON sb."batchId" = b."id"
`;

const normalise = (row: RawProductionRow): ProductionRow => ({
  ...row,
  goodQtyTotal: Number(row.goodQtyTotal),
  scrapQtyTotal: Number(row.scrapQtyTotal),
  subBatchCount: Number(row.subBatchCount),
});

export const productionRepository = {
  findById: (id: string, db: Db = prisma) =>
    db.productionBatch.findUnique({ where: { id } }),

  /** Locks the run row so two close-outs cannot interleave. */
  lockById: async (id: string, tx: Prisma.TransactionClient) => {
    const rows = await tx.$queryRaw<
      { id: string; status: string; productId: string; code: string }[]
    >`
      SELECT "id", "status", "productId", "code"
      FROM "ProductionBatch" WHERE "id" = ${id} FOR UPDATE
    `;
    return rows[0] ?? null;
  },

  async findRowById(id: string, db: Db = prisma): Promise<ProductionRow | null> {
    const rows = await db.$queryRaw<RawProductionRow[]>`
      ${SELECT_RUN} WHERE b."id" = ${id} LIMIT 1
    `;
    const row = rows[0];
    return row ? normalise(row) : null;
  },

  async listRows(
    filters: { status?: string; productId?: string; q?: string; from?: Date; to?: Date },
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: ProductionRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];

    if (filters.status) conditions.push(Prisma.sql`b."status"::text = ${filters.status}`);
    if (filters.productId) conditions.push(Prisma.sql`b."productId" = ${filters.productId}`);
    if (filters.from) conditions.push(Prisma.sql`b."createdAt" >= ${filters.from}`);
    if (filters.to) conditions.push(Prisma.sql`b."createdAt" <= ${filters.to}`);
    if (filters.q) conditions.push(Prisma.sql`b."code" ILIKE ${`%${filters.q}%`}`);

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<RawProductionRow[]>`
        ${SELECT_RUN} ${where}
        ORDER BY b."createdAt" DESC, b."code" DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (${SELECT_RUN} ${where}) t
      `,
    ]);

    return { rows: rows.map(normalise), total: Number(counted[0]?.total ?? 0) };
  },

  insertRun: (data: Prisma.ProductionBatchUncheckedCreateInput, tx: Prisma.TransactionClient) =>
    tx.productionBatch.create({ data, select: { id: true, code: true } }),

  insertBomSnapshot: (
    data: readonly Prisma.ProductionBomItemCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.productionBomItem.createMany({ data: [...data] }),

  insertSources: (
    data: readonly Prisma.ProductionBatchSourceCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.productionBatchSource.createMany({ data: [...data] }),

  /**
   * The bags currently feeding the run, with each component's per-unit
   * requirement from the run's OWN snapshot.
   */
  activeSources: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<SourceRow[]>`
      SELECT
        s."componentId", c."sku", c."name", c."value", pb."qtyPerUnit",
        s."componentBatchId", cb."code" AS "batchCode",
        m."name" AS "manufacturer", cb."lotRef", cb."qtyRemaining", cb."kind",
        s."queuedNextBatchId", qn."qtyRemaining" AS "queuedNextQtyRemaining"
      FROM "ProductionBatchSource" s
      JOIN "Component" c ON c."id" = s."componentId"
      JOIN "ComponentBatch" cb ON cb."id" = s."componentBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
      JOIN "ProductionBomItem" pb
        ON pb."batchId" = s."batchId" AND pb."componentId" = s."componentId"
      LEFT JOIN "ComponentBatch" qn ON qn."id" = s."queuedNextBatchId"
      WHERE s."batchId" = ${batchId} AND s."supersededAt" IS NULL
      ORDER BY c."sku"
    `,

  /**
   * For each BOM component left with NO active bag, the bag it last used.
   *
   * Closing a sub-batch supersedes whatever ran out, which removes it from
   * `activeSources`. Without this the run shows nothing to swap — the spent
   * bag has already left the active list — while `maxUnitsFor` reports 0
   * because the component has no source. That combination strands the run.
   */
  sourcesAwaitingReplacement: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<SourceRow[]>`
      SELECT DISTINCT ON (s."componentId")
        s."componentId", c."sku", c."name", c."value", pb."qtyPerUnit",
        s."componentBatchId", cb."code" AS "batchCode",
        m."name" AS "manufacturer", cb."lotRef", cb."qtyRemaining", cb."kind",
        s."queuedNextBatchId", qn."qtyRemaining" AS "queuedNextQtyRemaining"
      FROM "ProductionBatchSource" s
      JOIN "Component" c ON c."id" = s."componentId"
      JOIN "ComponentBatch" cb ON cb."id" = s."componentBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
      JOIN "ProductionBomItem" pb
        ON pb."batchId" = s."batchId" AND pb."componentId" = s."componentId"
      LEFT JOIN "ComponentBatch" qn ON qn."id" = s."queuedNextBatchId"
      WHERE s."batchId" = ${batchId}
        AND s."supersededAt" IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM "ProductionBatchSource" a
          WHERE a."batchId" = s."batchId"
            AND a."componentId" = s."componentId"
            AND a."supersededAt" IS NULL
        )
      ORDER BY s."componentId", s."supersededAt" DESC
    `,

  /**
   * What the shelf holds per component, for planning.
   *
   * Roll-over bags are excluded: each belongs to the run that built it and is
   * consumed whole, so counting them as free stock would promise material
   * that is already spoken for.
   *
   * `onActiveRuns` is the quantity sitting on bags that currently feed an
   * IN_PROGRESS run. It is NOT subtracted — those runs may never draw it all —
   * but a plan that only just fits should say so rather than look safe.
   */
  shelfStock: (db: Db = prisma) =>
    db.$queryRaw<
      {
        componentId: string;
        onHand: number;
        bagSizes: number[];
        onActiveRuns: number;
      }[]
    >`
      SELECT
        cb."componentId",
        COALESCE(SUM(cb."qtyRemaining"), 0)::int AS "onHand",
        COALESCE(ARRAY_AGG(cb."qtyRemaining" ORDER BY cb."qtyRemaining" DESC), '{}') AS "bagSizes",
        COALESCE(SUM(cb."qtyRemaining") FILTER (WHERE EXISTS (
          SELECT 1
          FROM "ProductionBatchSource" s
          JOIN "ProductionBatch" pb ON pb."id" = s."batchId"
          WHERE s."componentBatchId" = cb."id"
            AND s."supersededAt" IS NULL
            AND pb."status" = 'IN_PROGRESS'
        )), 0)::int AS "onActiveRuns"
      FROM "ComponentBatch" cb
      WHERE cb."qtyRemaining" > 0 AND cb."kind" = 'STANDARD'
      GROUP BY cb."componentId"
    `,

  /** Every BOM line of the named products, for a multi-product plan. */
  bomsForProducts: (productIds: readonly string[], db: Db = prisma) =>
    productIds.length === 0
      ? Promise.resolve(
          [] as { productId: string; componentId: string; qtyPerUnit: number }[],
        )
      : db.$queryRaw<{ productId: string; componentId: string; qtyPerUnit: number }[]>`
          SELECT bi."productId", bi."componentId", bi."qtyPerUnit"
          FROM "BomItem" bi
          WHERE bi."productId" = ANY(${productIds}::text[])
        `,

  /** Naming for the components and products a simulation reports on. */
  componentNames: (componentIds: readonly string[], db: Db = prisma) =>
    componentIds.length === 0
      ? Promise.resolve(
          [] as {
            id: string;
            sku: string;
            name: string;
            value: string | null;
            unit: string;
          }[],
        )
      : db.$queryRaw<
          { id: string; sku: string; name: string; value: string | null; unit: string }[]
        >`
          SELECT "id", "sku", "name", "value", "unit"
          FROM "Component"
          WHERE "id" = ANY(${componentIds}::text[])
        `,

  productNames: (productIds: readonly string[], db: Db = prisma) =>
    productIds.length === 0
      ? Promise.resolve([] as { id: string; sku: string; name: string }[])
      : db.$queryRaw<{ id: string; sku: string; name: string }[]>`
          SELECT "id", "sku", "name" FROM "Product" WHERE "id" = ANY(${productIds}::text[])
        `,

  bomSnapshot: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<{ componentId: string; sku: string; name: string; qtyPerUnit: number }[]>`
      SELECT pb."componentId", c."sku", c."name", pb."qtyPerUnit"
      FROM "ProductionBomItem" pb
      JOIN "Component" c ON c."id" = pb."componentId"
      WHERE pb."batchId" = ${batchId}
      ORDER BY c."sku"
    `,

  /**
   * The roll-over source rows just superseded that name where to continue.
   *
   * A roll-over bag is consumed whole by one sub-batch, so the moment it is
   * spent the run must move to the bag that topped it up — otherwise closing
   * out would strand the run on an empty bridge.
   */
  queuedNextFor: (
    batchId: string,
    componentIds: readonly string[],
    tx: Prisma.TransactionClient,
  ) =>
    tx.productionBatchSource.findMany({
      where: {
        batchId,
        componentId: { in: [...componentIds] },
        queuedNextBatchId: { not: null },
      },
      select: { componentId: true, queuedNextBatchId: true },
    }),

  /** Supersedes the named bags so a replacement can be selected. */
  supersedeSources: (
    batchId: string,
    componentIds: readonly string[],
    tx: Prisma.TransactionClient,
  ) =>
    tx.productionBatchSource.updateMany({
      where: { batchId, componentId: { in: [...componentIds] }, supersededAt: null },
      data: { supersededAt: new Date() },
    }),

  nextSubBatchSequence: async (
    batchId: string,
    tx: Prisma.TransactionClient,
  ): Promise<number> => {
    const rows = await tx.$queryRaw<{ max: number | null }[]>`
      SELECT MAX("sequence") AS "max" FROM "ProductionSubBatch" WHERE "batchId" = ${batchId}
    `;
    return (rows[0]?.max ?? 0) + 1;
  },

  insertSubBatch: (
    data: Prisma.ProductionSubBatchUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ) => tx.productionSubBatch.create({ data, select: { id: true, code: true } }),

  insertSubBatchSources: (
    data: readonly Prisma.ProductionSubBatchSourceCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.productionSubBatchSource.createMany({ data: [...data] }),

  insertFinishedMovement: (
    data: Prisma.FinishedMovementUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ) => tx.finishedMovement.create({ data }),

  setStatus: (
    id: string,
    data: Prisma.ProductionBatchUpdateInput,
    tx: Prisma.TransactionClient,
  ) => tx.productionBatch.update({ where: { id }, data }),

  subBatches: (batchId: string, db: Db = prisma) =>
    db.productionSubBatch.findMany({
      where: { batchId },
      orderBy: { sequence: 'asc' },
      include: { closedBy: { select: { id: true, name: true } } },
    }),

  /**
   * For every roll-over bag consumed by this run's sub-batches, the bags its
   * pieces actually came from.
   *
   * Without this a trace stops at the bridge and reports a bag with no maker,
   * which is the one place provenance could silently go missing.
   */
  rollOverPartsForRun: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<
      {
        rollOverId: string;
        componentBatchId: string;
        batchCode: string;
        manufacturer: string | null;
        lotRef: string | null;
        qty: number;
      }[]
    >`
      SELECT DISTINCT
        p."rollOverId", p."sourceBatchId" AS "componentBatchId",
        src."code" AS "batchCode", m."name" AS "manufacturer",
        src."lotRef", p."qty"
      FROM "ComponentBatchPart" p
      JOIN "ComponentBatch" src ON src."id" = p."sourceBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = src."manufacturerId"
      WHERE p."rollOverId" IN (
        SELECT sbs."componentBatchId"
        FROM "ProductionSubBatchSource" sbs
        JOIN "ProductionSubBatch" sb ON sb."id" = sbs."subBatchId"
        WHERE sb."batchId" = ${batchId}
      )
      ORDER BY src."code"
    `,

  subBatchConsumption: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<
      {
        subBatchId: string;
        componentId: string;
        sku: string;
        name: string;
        value: string | null;
        componentBatchId: string;
        batchCode: string;
        manufacturer: string | null;
        qtyConsumed: number;
        qtyDamaged: number;
      }[]
    >`
      SELECT
        sbs."subBatchId", sbs."componentId", c."sku", c."name", c."value",
        sbs."componentBatchId", cb."code" AS "batchCode",
        m."name" AS "manufacturer", sbs."qtyConsumed", sbs."qtyDamaged"
      FROM "ProductionSubBatchSource" sbs
      JOIN "ProductionSubBatch" sb ON sb."id" = sbs."subBatchId"
      JOIN "Component" c ON c."id" = sbs."componentId"
      JOIN "ComponentBatch" cb ON cb."id" = sbs."componentBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
      WHERE sb."batchId" = ${batchId}
      ORDER BY c."sku"
    `,
};
