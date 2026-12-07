import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const suppliersRepository = {
  findById: (id: string, db: Db = prisma) => db.supplier.findUnique({ where: { id } }),

  /** Name uniqueness ignores case (FR-MD-01), enforced by a LOWER() index. */
  findByName: async (name: string, db: Db = prisma) => {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Supplier" WHERE LOWER("name") = LOWER(${name}) LIMIT 1
    `;
    return rows[0] ?? null;
  },

  insert: (data: Prisma.SupplierCreateInput, db: Db = prisma) =>
    db.supplier.create({ data }),

  update: (id: string, data: Prisma.SupplierUpdateInput, db: Db = prisma) =>
    db.supplier.update({ where: { id }, data }),

  list: (
    where: Prisma.SupplierWhereInput,
    orderBy: Prisma.SupplierOrderByWithRelationInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) => db.supplier.findMany({ where, orderBy, skip, take }),

  count: (where: Prisma.SupplierWhereInput, db: Db = prisma) =>
    db.supplier.count({ where }),
};
