import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export interface BomRow {
  componentId: string;
  sku: string;
  name: string;
  value: string | null;
  unit: string;
  qtyPerUnit: number;
  onHand: number;
}

interface RawBomRow extends Omit<BomRow, 'onHand'> {
  onHand: bigint | number;
}

export const productsRepository = {
  findById: (id: string, db: Db = prisma) =>
    db.product.findUnique({
      where: { id },
      include: { baseProduct: { select: { id: true, sku: true, name: true } } },
    }),

  findBySku: (sku: string, db: Db = prisma) => db.product.findUnique({ where: { sku } }),

  insert: (data: Prisma.ProductCreateInput, db: Db = prisma) => db.product.create({ data }),

  update: (id: string, data: Prisma.ProductUpdateInput, db: Db = prisma) =>
    db.product.update({ where: { id }, data }),

  list: (
    where: Prisma.ProductWhereInput,
    orderBy: Prisma.ProductOrderByWithRelationInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) =>
    db.product.findMany({
      where,
      orderBy,
      skip,
      take,
      include: {
        _count: { select: { bomItems: true } },
        baseProduct: { select: { id: true, sku: true, name: true } },
      },
    }),

  /** Base-eligible products: no base of their own, so a variant chain stays one level deep. */
  listBaseOptions: (db: Db = prisma) =>
    db.product.findMany({
      where: { baseProductId: null, isActive: true },
      orderBy: { sku: 'asc' },
      select: { id: true, sku: true, name: true },
    }),

  count: (where: Prisma.ProductWhereInput, db: Db = prisma) => db.product.count({ where }),

  countBomItems: (productId: string, db: Db = prisma) =>
    db.bomItem.count({ where: { productId } }),

  /** The BOM with each component's derived on-hand across all its bags. */
  async bomWithStock(productId: string, db: Db = prisma): Promise<BomRow[]> {
    const rows = await db.$queryRaw<RawBomRow[]>`
      SELECT
        b."componentId", c."sku", c."name", c."value", c."unit", b."qtyPerUnit",
        COALESCE(s."onHand", 0) AS "onHand"
      FROM "BomItem" b
      JOIN "Component" c ON c."id" = b."componentId"
      LEFT JOIN (
        SELECT "componentId", SUM("qtyRemaining") AS "onHand"
        FROM "ComponentBatch" GROUP BY "componentId"
      ) s ON s."componentId" = b."componentId"
      WHERE b."productId" = ${productId}
      ORDER BY c."sku"
    `;
    return rows.map((row) => ({ ...row, onHand: Number(row.onHand) }));
  },

  /** Replaces the whole BOM. Caller owns the transaction. */
  async replaceBom(
    productId: string,
    items: readonly { componentId: string; qtyPerUnit: number }[],
    db: Db,
  ): Promise<void> {
    await db.bomItem.deleteMany({ where: { productId } });
    if (items.length === 0) return;

    await db.bomItem.createMany({
      data: items.map((item) => ({
        productId,
        componentId: item.componentId,
        qtyPerUnit: item.qtyPerUnit,
      })),
    });
  },

  /** Draft or in-progress runs block deactivating a product. */
  countOpenRuns: (productId: string, db: Db = prisma) =>
    db.productionBatch.count({
      where: { productId, status: { in: ['DRAFT', 'IN_PROGRESS'] } },
    }),
};
