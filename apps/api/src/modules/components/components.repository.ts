import { Prisma, type MountingType } from '@prisma/client';

import { COMPONENT_IN_USE } from '../../shared/db/component-in-use.js';
import { prisma, type Db } from '../../shared/db/prisma.js';

/** A component joined with its derived stock figures. */
export interface ComponentRow {
  id: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  name: string;
  value: string | null;
  packageType: string | null;
  mountingType: MountingType | null;
  attributes: Prisma.JsonValue;
  rack: string | null;
  location: string | null;
  bin: string | null;
  mpn: string | null;
  description: string | null;
  unit: string;
  reorderLevel: number;
  isSystem: boolean;
  isActive: boolean;
  onHand: number;
  openBatchCount: number;
  createdAt: Date;
  updatedAt: Date;
}

interface RawComponentRow extends Omit<ComponentRow, 'onHand' | 'openBatchCount'> {
  onHand: bigint | number;
  openBatchCount: bigint | number;
}

/**
 * On-hand is DERIVED — the sum of qtyRemaining across the component's batches,
 * never a stored counter. Computed in SQL rather than per row, because the
 * component list is the hottest read in the product and a per-row aggregate
 * would be an N+1 over 5,000 components.
 */
const SELECT_WITH_STOCK = Prisma.sql`
  SELECT
    c."id", c."sku", c."categoryId", cat."name" AS "categoryName",
    c."name", c."value", c."packageType", c."mpn", c."description",
    c."mountingType", c."attributes", rk."name" AS "rack", lo."name" AS "location", bn."name" AS "bin",
    c."unit", c."reorderLevel", c."isSystem", c."isActive", c."createdAt", c."updatedAt",
    COALESCE(s."onHand", 0) AS "onHand",
    COALESCE(s."openBatchCount", 0) AS "openBatchCount"
  FROM "Component" c
  JOIN "Category" cat ON cat."id" = c."categoryId"
  LEFT JOIN "Rack" rk ON rk."id" = c."rackId"
  LEFT JOIN "Location" lo ON lo."id" = c."locationId"
  LEFT JOIN "Bin" bn ON bn."id" = c."binId"
  LEFT JOIN (
    SELECT "componentId",
           SUM("qtyRemaining") AS "onHand",
           COUNT(*) FILTER (WHERE "qtyRemaining" > 0) AS "openBatchCount"
    FROM "ComponentBatch"
    GROUP BY "componentId"
  ) s ON s."componentId" = c."id"
`;

function normalise(row: RawComponentRow): ComponentRow {
  return { ...row, onHand: Number(row.onHand), openBatchCount: Number(row.openBatchCount) };
}

export const componentsRepository = {
  findById: (id: string, db: Db = prisma) => db.component.findUnique({ where: { id } }),

  findBySku: (sku: string, db: Db = prisma) => db.component.findUnique({ where: { sku } }),

  /** The active component holding an assembly-hall bin, if any. */
  findActiveInBin: (binId: string, exceptId: string | undefined, db: Db = prisma) =>
    db.component.findFirst({
      where: {
        binId,
        isActive: true,
        ...(exceptId === undefined ? {} : { id: { not: exceptId } }),
      },
      select: { sku: true },
    }),

  insert: (data: Prisma.ComponentUncheckedCreateInput, db: Db = prisma) =>
    db.component.create({ data }),

  update: (id: string, data: Prisma.ComponentUncheckedUpdateInput, db: Db = prisma) =>
    db.component.update({ where: { id } , data }),

  async findWithStock(id: string, db: Db = prisma): Promise<ComponentRow | null> {
    const rows = await db.$queryRaw<RawComponentRow[]>`
      ${SELECT_WITH_STOCK} WHERE c."id" = ${id} LIMIT 1
    `;
    const row = rows[0];
    return row ? normalise(row) : null;
  },

  async listWithStock(
    filters: {
      q?: string;
      categoryId?: string;
      isActive?: boolean;
      isSystem?: boolean;
      inUse?: boolean;
      lowStock?: boolean;
    },
    sort: 'sku' | 'name' | 'onHand' | 'createdAt',
    dir: 'asc' | 'desc',
    skip: number,
    take: number,
    db: Db = prisma,
  ): Promise<{ rows: ComponentRow[]; total: number }> {
    const conditions: Prisma.Sql[] = [];

    if (filters.q) {
      const like = `%${filters.q}%`;
      conditions.push(
        Prisma.sql`(c."sku" ILIKE ${like} OR c."name" ILIKE ${like} OR c."value" ILIKE ${like} OR c."mpn" ILIKE ${like})`,
      );
    }
    if (filters.categoryId) {
      conditions.push(Prisma.sql`c."categoryId" = ${filters.categoryId}`);
    }
    if (filters.isActive !== undefined) {
      conditions.push(Prisma.sql`c."isActive" = ${filters.isActive}`);
    }
    if (filters.isSystem !== undefined) {
      conditions.push(Prisma.sql`c."isSystem" = ${filters.isSystem}`);
    }
    if (filters.inUse) {
      conditions.push(COMPONENT_IN_USE);
    }
    // "Low" means at or below the reorder level (FR-MD / HP-9).
    if (filters.lowStock) {
      conditions.push(Prisma.sql`COALESCE(s."onHand", 0) <= c."reorderLevel"`);
    }

    const where =
      conditions.length > 0
        ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`
        : Prisma.empty;

    // Column names are from a closed enum in the DTO, never raw input.
    const orderColumn = {
      sku: Prisma.sql`c."sku"`,
      name: Prisma.sql`c."name"`,
      onHand: Prisma.sql`COALESCE(s."onHand", 0)`,
      createdAt: Prisma.sql`c."createdAt"`,
    }[sort];
    const orderDir = dir === 'desc' ? Prisma.sql`DESC` : Prisma.sql`ASC`;

    const [rows, counted] = await Promise.all([
      db.$queryRaw<RawComponentRow[]>`
        ${SELECT_WITH_STOCK} ${where}
        ORDER BY ${orderColumn} ${orderDir}
        LIMIT ${take} OFFSET ${skip}
      `,
      db.$queryRaw<{ total: bigint }[]>`
        SELECT COUNT(*) AS "total" FROM (
          ${SELECT_WITH_STOCK} ${where}
        ) t
      `,
    ]);

    return {
      rows: rows.map(normalise),
      total: Number(counted[0]?.total ?? 0),
    };
  },

  /** Open batches block deactivation — stock on the shelf must stay visible. */
  countOpenBatches: (componentId: string, db: Db = prisma) =>
    db.componentBatch.count({ where: { componentId, qtyRemaining: { gt: 0 } } }),

  /** Membership of an active product's BOM also blocks deactivation. */
  countActiveBomUses: (componentId: string, db: Db = prisma) =>
    db.bomItem.count({ where: { componentId, product: { isActive: true } } }),
};
