import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '@prisma/client';

import { env, isProduction } from '../../config/env.js';

/**
 * The connection, given to `pg` as discrete fields rather than as the URL.
 *
 * `pg` ignores an explicit `ssl` option when a `connectionString` is also
 * present, and the TLS config it derives from the URL carries no SNI server
 * name. Managed Postgres that routes on SNI — Neon, Supabase and friends —
 * then never answers the handshake, so the connection hangs until it times
 * out with `ETIMEDOUT` and nothing pointing at the cause. Taking the URL
 * apart here is what lets the server name be set.
 *
 * `sslmode=disable`, or a localhost URL that says nothing about TLS, means a
 * local database speaking no TLS at all; everything else gets a verified
 * connection.
 */
function connectionFor(databaseUrl: string) {
  const url = new URL(databaseUrl);
  const mode = url.searchParams.get('sslmode');
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  const plaintext = mode === 'disable' || (isLocal && mode === null);

  return {
    host: url.hostname,
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, ''),
    // `servername` is the whole point: it is what carries SNI.
    ssl: plaintext ? false : { servername: url.hostname },
  };
}

// Prisma 7 takes the connection through a driver adapter rather than a `url`
// in schema.prisma.
const adapter = new PrismaPg(connectionFor(env.DATABASE_URL), {
  schema: new URL(env.DATABASE_URL).searchParams.get('schema') ?? undefined,
});

export const prisma = new PrismaClient({
  adapter,
  log: isProduction ? ['warn', 'error'] : ['warn', 'error'],
});

/** Accepted by every repository function so a service can pass a transaction. */
export type Db = PrismaClient | Prisma.TransactionClient;
