import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const usersRepository = {
  findById: (id: string, db: Db = prisma) => db.user.findUnique({ where: { id } }),

  findByEmail: (email: string, db: Db = prisma) =>
    db.user.findUnique({ where: { email } }),

  insert: (data: Prisma.UserCreateInput, db: Db = prisma) => db.user.create({ data }),

  update: (id: string, data: Prisma.UserUpdateInput, db: Db = prisma) =>
    db.user.update({ where: { id }, data }),

  countActiveAdmins: (db: Db = prisma) =>
    db.user.count({ where: { role: 'ADMIN', isActive: true } }),

  list: (
    where: Prisma.UserWhereInput,
    skip: number,
    take: number,
    db: Db = prisma,
  ) =>
    db.user.findMany({
      where,
      skip,
      take,
      orderBy: [{ name: 'asc' }],
    }),

  count: (where: Prisma.UserWhereInput, db: Db = prisma) => db.user.count({ where }),
};
