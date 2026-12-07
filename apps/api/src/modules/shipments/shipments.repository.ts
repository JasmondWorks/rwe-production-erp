import { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export interface ShipmentRow {
  id: string;
  code: string;
  distributorId: string;
  distributorName: string;
  shippedAt: Date;
  reference: string | null;
  note: string | null;
  lineCount: number;
  totalQty: number;
  createdById: string;
  createdByName: string;
  createdAt: Date;
}

interface RawShipmentRow extends Omit<ShipmentRow, 'lineCount' | 'totalQty'> {
  lineCount: bigint | number;
  totalQty: bigint | number;
}

export interface FinishedRow {
  subBatchId: string;
  subBatchCode: string;
  runCode: string;
  productId: string;
  productSku: string;
  productName: string;
  goodQty: number;
  shippedQty: number;
  remaining: number;
  closedAt: Date;
}

interface RawFinishedRow
  extends Omit<FinishedRow, 'shippedQty' | 'remaining'> {
  shippedQty: bigint | number;
  remaining: bigint | number;
}

const SELECT_SHIPMENT = Prisma.sql`
  SELECT
    s."id", s."code", s."distributorId", d."name" AS "distributorName",
    s."shippedAt", s."reference", s."note",
    s."createdById", u."name" AS "createdByName", s."createdAt",
    COALESCE(l."lineCount", 0) AS "lineCount",
    COALESCE(l."totalQty", 0) AS "totalQty"
  FROM "Shipment" s
  JOIN "Distributor" d ON d."id" = s."distributorId"
  JOIN "User" u ON u."id" = s."createdById"
  LEFT JOIN (
    SELECT "shipmentId", COUNT(*) AS "lineCount", SUM("qty") AS "totalQty"
    FROM "ShipmentLine" GROUP BY "shipmentId"
  ) l ON l."shipmentId" = s."id"
`;

/**
 * Finished stock per sub-batch. `remaining` is DERIVED from the ledger — the
 * sum of every finished movement for that sub-batch — never a stored counter.
 */
const SELECT_FINISHED = Prisma.sql`
  SELECT
    sb."id" AS "subBatchId", sb."code" AS "subBatchCode",
    pb."code" AS "runCode",
    p."id" AS "productId", p."sku" AS "productSku", p."name" AS "productName",
    sb."goodQty", sb."closedAt",
    COALESCE(-SUM(CASE WHEN fm."type" = 'SHIPMENT' THEN fm."qty" ELSE 0 END), 0) AS "shippedQty",
    COALESCE(SUM(fm."qty"), 0) AS "remaining"
  FROM "ProductionSubBatch" sb
  JOIN "ProductionBatch" pb ON pb."id" = sb."batchId"
  JOIN "Product" p ON p."id" = pb."productId"
  LEFT JOIN "FinishedMovement" fm ON fm."subBatchId" = sb."id"
  GROUP BY sb."id", sb."code", pb."code", p."id", p."sku", p."name", sb."goodQty", sb."closedAt"
`;

const normaliseShipment = (row: RawShipmentRow): ShipmentRow => ({
  ...row,
  lineCount: Number(row.lineCount),
  totalQty: Number(row.totalQty),
});

const normaliseFinished = (row: RawFinishedRow): FinishedRow => ({
  ...row,
  shippedQty: Number(row.shippedQty),
  remaining: Number(row.remaining),
});

export const shipmentsRepository = {
  async findRowById(id: string, db: Db = prisma): Promise<ShipmentRow | null> {
    const rows = await db.$queryRaw<RawShipmentRow[]>`
      ${SELECT_SHIPMENT} WHERE s."id" = ${id} LIMIT 1
    `;
    const row = rows[0];
    return row ? normaliseShipment(row) : null;
  },

  async listRows(
    filters: {
      distributorId?: string;
      subBatchId?: string;
      q?: string;
      from?: Date;
      to?: Date;
    },
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: ShipmentRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];

    if (filters.distributorId) {
      conditions.push(Prisma.sql`s."distributorId" = ${filters.distributorId}`);
    }
    if (filters.subBatchId) {
      conditions.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "ShipmentLine" sl
        WHERE sl."shipmentId" = s."id" AND sl."subBatchId" = ${filters.subBatchId}
      )`);
    }
    if (filters.from) conditions.push(Prisma.sql`s."shippedAt" >= ${filters.from}`);
    if (filters.to) conditions.push(Prisma.sql`s."shippedAt" <= ${filters.to}`);
    if (filters.q) {
      const like = `%${filters.q}%`;
      conditions.push(Prisma.sql`(s."code" ILIKE ${like} OR s."reference" ILIKE ${like})`);
    }

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<RawShipmentRow[]>`
        ${SELECT_SHIPMENT} ${where}
        ORDER BY s."shippedAt" DESC, s."code" DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (${SELECT_SHIPMENT} ${where}) t
      `,
    ]);

    return { rows: rows.map(normaliseShipment), total: Number(counted[0]?.total ?? 0) };
  },

  lines: (shipmentId: string, db: Db = prisma) =>
    db.$queryRaw<
      {
        id: string;
        subBatchId: string;
        subBatchCode: string;
        productId: string;
        productSku: string;
        productName: string;
        qty: number;
      }[]
    >`
      SELECT
        sl."id", sl."subBatchId", sb."code" AS "subBatchCode",
        p."id" AS "productId", p."sku" AS "productSku", p."name" AS "productName",
        sl."qty"
      FROM "ShipmentLine" sl
      JOIN "ProductionSubBatch" sb ON sb."id" = sl."subBatchId"
      JOIN "ProductionBatch" pb ON pb."id" = sb."batchId"
      JOIN "Product" p ON p."id" = pb."productId"
      WHERE sl."shipmentId" = ${shipmentId}
      ORDER BY sb."code"
    `,

  /**
   * Locks the named sub-batches and returns their finished remaining.
   *
   * FOR UPDATE on ProductionSubBatch is a lock, not an UPDATE, so the
   * append-only trigger does not fire. Fixed ordering avoids a deadlock when
   * two shipments touch the same sub-batches.
   */
  async lockFinished(
    subBatchIds: readonly string[],
    tx: Prisma.TransactionClient,
  ): Promise<Map<string, { code: string; productId: string; remaining: number }>> {
    if (subBatchIds.length === 0) return new Map();

    await tx.$queryRaw`
      SELECT "id" FROM "ProductionSubBatch"
      WHERE "id" = ANY(${subBatchIds}::text[])
      ORDER BY "id" FOR UPDATE
    `;

    const rows = await tx.$queryRaw<
      { id: string; code: string; productId: string; remaining: bigint | number }[]
    >`
      SELECT sb."id", sb."code", pb."productId",
             COALESCE(SUM(fm."qty"), 0) AS "remaining"
      FROM "ProductionSubBatch" sb
      JOIN "ProductionBatch" pb ON pb."id" = sb."batchId"
      LEFT JOIN "FinishedMovement" fm ON fm."subBatchId" = sb."id"
      WHERE sb."id" = ANY(${subBatchIds}::text[])
      GROUP BY sb."id", sb."code", pb."productId"
    `;

    return new Map(
      rows.map((row) => [
        row.id,
        { code: row.code, productId: row.productId, remaining: Number(row.remaining) },
      ]),
    );
  },

  insertShipment: (
    data: Prisma.ShipmentUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ) => tx.shipment.create({ data, select: { id: true, code: true } }),

  insertLine: (
    data: Prisma.ShipmentLineUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ) => tx.shipmentLine.create({ data, select: { id: true } }),

  insertFinishedMovement: (
    data: Prisma.FinishedMovementUncheckedCreateInput,
    tx: Prisma.TransactionClient,
  ) => tx.finishedMovement.create({ data }),

  async finishedStock(
    filters: { productId?: string; availableOnly?: boolean },
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: FinishedRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];
    if (filters.productId) conditions.push(Prisma.sql`"productId" = ${filters.productId}`);
    if (filters.availableOnly) conditions.push(Prisma.sql`"remaining" > 0`);

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<RawFinishedRow[]>`
        SELECT * FROM (${SELECT_FINISHED}) f ${where}
        ORDER BY "closedAt" DESC, "subBatchCode" DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (SELECT * FROM (${SELECT_FINISHED}) f ${where}) t
      `,
    ]);

    return { rows: rows.map(normaliseFinished), total: Number(counted[0]?.total ?? 0) };
  },
};
