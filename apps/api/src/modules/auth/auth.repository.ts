import type { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

export const authRepository = {
  findByEmail: (email: string, db: Db = prisma) =>
    db.user.findUnique({ where: { email } }),

  findById: (id: string, db: Db = prisma) => db.user.findUnique({ where: { id } }),

  touchLastLogin: (id: string, at: Date, db: Db = prisma) =>
    db.user.update({ where: { id }, data: { lastLoginAt: at } }),

  updatePassword: (
    id: string,
    data: Pick<Prisma.UserUpdateInput, 'passwordHash' | 'mustChangePassword' | 'tokenVersion'>,
    db: Db = prisma,
  ) => db.user.update({ where: { id }, data }),
};
