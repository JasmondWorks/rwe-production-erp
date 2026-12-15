import { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

/** A batch joined with the names a screen or label needs. */
export interface BatchRow {
  id: string;
  code: string;
  kind: 'STANDARD' | 'ROLL_OVER';
  componentId: string;
  componentSku: string;
  componentName: string;
  componentValue: string | null;
  componentUnit: string;
  manufacturerId: string | null;
  manufacturerName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  qtyReceived: number;
  qtyRemaining: number;
  lotRef: string | null;
  rack: string | null;
  location: string | null;
  bin: string | null;
  shipmentCode: string | null;
  bags: number[];
  departureDate: Date | null;
  arrivalDate: Date;
  note: string | null;
  createdAt: Date;
}

const SELECT_BATCH = Prisma.sql`
  SELECT
    b."id", b."code", b."kind", b."componentId",
    c."sku" AS "componentSku", c."name" AS "componentName",
    c."value" AS "componentValue", c."unit" AS "componentUnit",
    b."manufacturerId", m."name" AS "manufacturerName",
    b."supplierId", s."name" AS "supplierName",
    b."qtyReceived", b."qtyRemaining", b."lotRef",
    rk."name" AS "rack", lo."name" AS "location", bn."name" AS "bin", sh."code" AS "shipmentCode",
    ARRAY(
      SELECT g."qty" FROM "ComponentBag" g
      WHERE g."componentBatchId" = b."id" ORDER BY g."sequence"
    ) AS "bags",
    b."departureDate", b."arrivalDate", b."note", b."createdAt"
  FROM "ComponentBatch" b
  JOIN "Component" c ON c."id" = b."componentId"
  LEFT JOIN "Manufacturer" m ON m."id" = b."manufacturerId"
  LEFT JOIN "Supplier" s ON s."id" = b."supplierId"
  LEFT JOIN "ReceivedShipment" sh ON sh."id" = b."shipmentId"
  LEFT JOIN "Rack" rk ON rk."id" = b."rackId"
  LEFT JOIN "Location" lo ON lo."id" = b."locationId"
  LEFT JOIN "Bin" bn ON bn."id" = b."binId"
`;

export const componentBatchesRepository = {
  findById: (id: string, db: Db = prisma) =>
    db.componentBatch.findUnique({ where: { id } }),

  findByCode: (code: string, db: Db = prisma) =>
    db.componentBatch.findUnique({ where: { code } }),

  async findRowById(id: string, db: Db = prisma): Promise<BatchRow | null> {
    const rows = await db.$queryRaw<BatchRow[]>`
      ${SELECT_BATCH} WHERE b."id" = ${id} LIMIT 1
    `;
    return rows[0] ?? null;
  },

  async findRowByCode(code: string, db: Db = prisma): Promise<BatchRow | null> {
    const rows = await db.$queryRaw<BatchRow[]>`
      ${SELECT_BATCH} WHERE b."code" = ${code} LIMIT 1
    `;
    return rows[0] ?? null;
  },

  /** A shipment's batches, in the order they were logged. */
  findRowsByShipment: (shipmentId: string, db: Db = prisma) =>
    db.$queryRaw<BatchRow[]>`
      ${SELECT_BATCH} WHERE b."shipmentId" = ${shipmentId} ORDER BY b."code"
    `,

  setPlacement: (id: string, placement: Prisma.ComponentBatchUncheckedUpdateInput, db: Db = prisma) =>
    db.componentBatch.update({ where: { id }, data: placement, select: { id: true } }),

  async listRows(
    filters: {
      componentId?: string;
      manufacturerId?: string;
      supplierId?: string;
      hasStock?: boolean;
      kind?: 'STANDARD' | 'ROLL_OVER';
      q?: string;
    },
    sort: 'code' | 'arrivalDate' | 'qtyRemaining',
    dir: 'asc' | 'desc',
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: BatchRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];

    if (filters.componentId) conditions.push(Prisma.sql`b."componentId" = ${filters.componentId}`);
    if (filters.manufacturerId) {
      conditions.push(Prisma.sql`b."manufacturerId" = ${filters.manufacturerId}`);
    }
    if (filters.supplierId) conditions.push(Prisma.sql`b."supplierId" = ${filters.supplierId}`);
    if (filters.hasStock !== undefined) {
      conditions.push(
        filters.hasStock
          ? Prisma.sql`b."qtyRemaining" > 0`
          : Prisma.sql`b."qtyRemaining" = 0`,
      );
    }
    if (filters.kind) conditions.push(Prisma.sql`b."kind" = ${filters.kind}::"BatchKind"`);
    if (filters.q) {
      const like = `%${filters.q}%`;
      conditions.push(
        Prisma.sql`(b."code" ILIKE ${like} OR b."lotRef" ILIKE ${like} OR c."sku" ILIKE ${like} OR sh."code" ILIKE ${like})`,
      );
    }

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    // From a closed enum in the DTO, never raw input.
    const orderColumn = {
      code: Prisma.sql`b."code"`,
      arrivalDate: Prisma.sql`b."arrivalDate"`,
      qtyRemaining: Prisma.sql`b."qtyRemaining"`,
    }[sort];
    const orderDir = dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<BatchRow[]>`
        ${SELECT_BATCH} ${where}
        ORDER BY ${orderColumn} ${orderDir}, b."code" ASC
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (${SELECT_BATCH} ${where}) t
      `,
    ]);

    return { rows, total: Number(counted[0]?.total ?? 0) };
  },

  /**
   * Locks the named batches for update, in a fixed order.
   *
   * Consistent lock ordering across transactions is what prevents a deadlock
   * when two runs need the same two batches.
   */
  lockByIds: (ids: readonly string[], tx: Prisma.TransactionClient) =>
    ids.length === 0
      ? Promise.resolve([] as { id: string; componentId: string; qtyRemaining: number }[])
      : tx.$queryRaw<{ id: string; componentId: string; qtyRemaining: number }[]>`
          SELECT "id", "componentId", "qtyRemaining"
          FROM "ComponentBatch"
          WHERE "id" = ANY(${ids}::text[])
          ORDER BY "id"
          FOR UPDATE
        `,

  insertMany: (
    data: readonly Prisma.ComponentBatchCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.componentBatch.createMany({ data: [...data] }),

  /**
   * Draws down one batch, guarded.
   *
   * The `qtyRemaining >= qty` predicate is the real safety net: if a concurrent
   * transaction got there first the UPDATE matches no row, and we fail loudly
   * rather than writing negative stock.
   */
  async drawDown(
    batchId: string,
    qty: number,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const updated = await tx.$executeRaw`
      UPDATE "ComponentBatch"
      SET "qtyRemaining" = "qtyRemaining" - ${qty}
      WHERE "id" = ${batchId} AND "qtyRemaining" >= ${qty}
    `;

    if (updated !== 1) {
      throw new Error(
        `Guarded draw-down failed for batch ${batchId}: another transaction consumed it first`,
      );
    }
  },

  /**
   * Creates a bridging bag. Separate from `insertMany` because a roll-over is
   * never received from anyone: it has no manufacturer, no supplier and no
   * arrival from outside, and allowing those fields here would invite a caller
   * to invent them.
   */
  insertRollOver: (
    data: {
      code: string;
      componentId: string;
      qtyReceived: number;
      qtyRemaining: number;
      arrivalDate: Date;
      note: string;
      createdById: string;
    },
    tx: Prisma.TransactionClient,
  ) => tx.componentBatch.create({ data: { ...data, kind: 'ROLL_OVER' } }),

  insertParts: (
    data: readonly Prisma.ComponentBatchPartCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.componentBatchPart.createMany({ data: [...data] }),

  insertMovements: (
    data: readonly Prisma.ComponentMovementCreateManyInput[],
    tx: Prisma.TransactionClient,
  ) => tx.componentMovement.createMany({ data: [...data] }),

  /** Consumed so far — qtyReceived is immutable, so this is derived. */
  consumedFor: (row: { qtyReceived: number; qtyRemaining: number }) =>
    row.qtyReceived - row.qtyRemaining,

  countMovements: (componentBatchId: string, db: Db = prisma) =>
    db.componentMovement.count({ where: { componentBatchId } }),
};
