import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@prisma/client';

import { env, isProduction } from '../../config/env.js';

// Prisma 7 takes the connection through a driver adapter rather than a `url`
// in schema.prisma.
const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });

export const prisma = new PrismaClient({
  adapter,
  log: isProduction ? ['warn', 'error'] : ['warn', 'error'],
});

/** Accepted by every repository function so a service can pass a transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;
