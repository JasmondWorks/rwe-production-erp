import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const categoriesRepository = {
  findById: (id: string, db: Db = prisma) => db.category.findUnique({ where: { id } }),

  findByName: async (name: string, db: Db = prisma) => {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Category" WHERE LOWER("name") = LOWER(${name}) LIMIT 1
    `;
    return rows[0] ?? null;
  },

  insert: (data: Prisma.CategoryCreateInput, db: Db = prisma) =>
    db.category.create({ data, include: { _count: { select: { components: true } } } }),

  update: (id: string, data: Prisma.CategoryUpdateInput, db: Db = prisma) =>
    db.category.update({
      where: { id },
      data,
      include: { _count: { select: { components: true } } },
    }),

  list: (
    where: Prisma.CategoryWhereInput,
    orderBy: Prisma.CategoryOrderByWithRelationInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) =>
    db.category.findMany({
      where,
      orderBy,
      skip,
      take,
      include: { _count: { select: { components: true } } },
    }),

  count: (where: Prisma.CategoryWhereInput, db: Db = prisma) =>
    db.category.count({ where }),

  countActiveComponents: (categoryId: string, db: Db = prisma) =>
    db.component.count({ where: { categoryId, isActive: true } }),
};
