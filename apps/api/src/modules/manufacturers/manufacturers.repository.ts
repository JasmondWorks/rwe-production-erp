import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const manufacturersRepository = {
  findById: (id: string, db: Db = prisma) =>
    db.manufacturer.findUnique({ where: { id } }),

  findByName: async (name: string, db: Db = prisma) => {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Manufacturer" WHERE LOWER("name") = LOWER(${name}) LIMIT 1
    `;
    return rows[0] ?? null;
  },

  insert: (data: Prisma.ManufacturerCreateInput, db: Db = prisma) =>
    db.manufacturer.create({
      data,
      include: { _count: { select: { componentBatches: true } } },
    }),

  update: (id: string, data: Prisma.ManufacturerUpdateInput, db: Db = prisma) =>
    db.manufacturer.update({
      where: { id },
      data,
      include: { _count: { select: { componentBatches: true } } },
    }),

  list: (
    where: Prisma.ManufacturerWhereInput,
    orderBy: Prisma.ManufacturerOrderByWithRelationInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) =>
    db.manufacturer.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { _count: { select: { componentBatches: true } } },
    }),

  count: (where: Prisma.ManufacturerWhereInput, db: Db = prisma) =>
    db.manufacturer.count({ where }),

  /** Open bags from this manufacturer — blocks deactivation while stock exists. */
  countOpenBatches: (manufacturerId: string, db: Db = prisma) =>
    db.componentBatch.count({ where: { manufacturerId, qtyRemaining: { gt: 0 } } }),
};
