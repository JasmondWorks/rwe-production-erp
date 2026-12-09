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
        m."name" AS "manufacturer", cb."lotRef", cb."qtyRemaining"
      FROM "ProductionBatchSource" s
      JOIN "Component" c ON c."id" = s."componentId"
      JOIN "ComponentBatch" cb ON cb."id" = s."componentBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
      JOIN "ProductionBomItem" pb
        ON pb."batchId" = s."batchId" AND pb."componentId" = s."componentId"
      WHERE s."batchId" = ${batchId} AND s."supersededAt" IS NULL
      ORDER BY c."sku"
    `,

  bomSnapshot: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<{ componentId: string; sku: string; name: string; qtyPerUnit: number }[]>`
      SELECT pb."componentId", c."sku", c."name", pb."qtyPerUnit"
      FROM "ProductionBomItem" pb
      JOIN "Component" c ON c."id" = pb."componentId"
      WHERE pb."batchId" = ${batchId}
      ORDER BY c."sku"
    `,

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

  subBatchConsumption: (batchId: string, db: Db = prisma) =>
    db.$queryRaw<
      {
        subBatchId: string;
        componentId: string;
        sku: string;
        componentBatchId: string;
        batchCode: string;
        manufacturer: string | null;
        qtyConsumed: number;
      }[]
    >`
      SELECT
        sbs."subBatchId", sbs."componentId", c."sku",
        sbs."componentBatchId", cb."code" AS "batchCode",
        m."name" AS "manufacturer", sbs."qtyConsumed"
      FROM "ProductionSubBatchSource" sbs
      JOIN "ProductionSubBatch" sb ON sb."id" = sbs."subBatchId"
      JOIN "Component" c ON c."id" = sbs."componentId"
      JOIN "ComponentBatch" cb ON cb."id" = sbs."componentBatchId"
      LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
      WHERE sb."batchId" = ${batchId}
      ORDER BY c."sku"
    `,
};
