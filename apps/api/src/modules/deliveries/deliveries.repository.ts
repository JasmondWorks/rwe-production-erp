import { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export interface DeliveryRow {
  id: string;
  code: string;
  supplierId: string;
  supplierName: string;
  reference: string | null;
  departureDate: Date | null;
  arrivalDate: Date;
  note: string | null;
  batchCount: number;
  totalQty: number;
  createdById: string;
  createdByName: string;
  createdAt: Date;
}

interface RawDeliveryRow extends Omit<DeliveryRow, 'batchCount' | 'totalQty'> {
  batchCount: bigint | number;
  totalQty: bigint | number;
}

const SELECT_DELIVERY = Prisma.sql`
  SELECT
    d."id", d."code", d."supplierId", s."name" AS "supplierName",
    d."reference", d."departureDate", d."arrivalDate", d."note",
    d."createdById", u."name" AS "createdByName", d."createdAt",
    COALESCE(b."batchCount", 0) AS "batchCount",
    COALESCE(b."totalQty", 0) AS "totalQty"
  FROM "Delivery" d
  JOIN "Supplier" s ON s."id" = d."supplierId"
  JOIN "User" u ON u."id" = d."createdById"
  LEFT JOIN (
    SELECT "deliveryId", COUNT(*) AS "batchCount", SUM("qtyReceived") AS "totalQty"
    FROM "ComponentBatch" WHERE "deliveryId" IS NOT NULL GROUP BY "deliveryId"
  ) b ON b."deliveryId" = d."id"
`;

const normalise = (row: RawDeliveryRow): DeliveryRow => ({
  ...row,
  batchCount: Number(row.batchCount),
  totalQty: Number(row.totalQty),
});

export const deliveriesRepository = {
  insert: (data: Prisma.DeliveryUncheckedCreateInput, tx: Prisma.TransactionClient) =>
    tx.delivery.create({ data, select: { id: true, code: true } }),

  async findRowById(id: string, db: Db = prisma): Promise<DeliveryRow | null> {
    const rows = await db.$queryRaw<RawDeliveryRow[]>`
      ${SELECT_DELIVERY} WHERE d."id" = ${id} LIMIT 1
    `;
    const row = rows[0];
    return row ? normalise(row) : null;
  },

  async listRows(
    filters: { supplierId?: string; q?: string; from?: Date; to?: Date },
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: DeliveryRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];

    if (filters.supplierId) conditions.push(Prisma.sql`d."supplierId" = ${filters.supplierId}`);
    if (filters.from) conditions.push(Prisma.sql`d."arrivalDate" >= ${filters.from}`);
    if (filters.to) conditions.push(Prisma.sql`d."arrivalDate" <= ${filters.to}`);
    if (filters.q) {
      const like = `%${filters.q}%`;
      conditions.push(Prisma.sql`(d."code" ILIKE ${like} OR d."reference" ILIKE ${like})`);
    }

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<RawDeliveryRow[]>`
        ${SELECT_DELIVERY} ${where}
        ORDER BY d."arrivalDate" DESC, d."code" DESC
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (${SELECT_DELIVERY} ${where}) t
      `,
    ]);

    return { rows: rows.map(normalise), total: Number(counted[0]?.total ?? 0) };
  },
};
