import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const distributorsRepository = {
  findById: (id: string, db: Db = prisma) =>
    db.distributor.findUnique({ where: { id } }),

  /** Name uniqueness ignores case (FR-MD-02), enforced by a LOWER() index. */
  findByName: async (name: string, db: Db = prisma) => {
    const rows = await db.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "Distributor" WHERE LOWER("name") = LOWER(${name}) LIMIT 1
    `;
    return rows[0] ?? null;
  },

  insert: (data: Prisma.DistributorCreateInput, db: Db = prisma) =>
    db.distributor.create({ data }),

  update: (id: string, data: Prisma.DistributorUpdateInput, db: Db = prisma) =>
    db.distributor.update({ where: { id }, data }),

  list: (
    where: Prisma.DistributorWhereInput,
    orderBy: Prisma.DistributorOrderByWithRelationInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) => db.distributor.findMany({ where, orderBy, skip, take }),

  count: (where: Prisma.DistributorWhereInput, db: Db = prisma) =>
    db.distributor.count({ where }),
};
