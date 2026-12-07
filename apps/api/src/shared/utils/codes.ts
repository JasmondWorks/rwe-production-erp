import type { Prisma } from '@prisma/client';

export type CodePrefix = 'R' | 'B' | 'S';

/**
 * Issues the next code for a prefix and year, e.g. R-2026-0007.
 *
 * The counter is incremented inside the caller's transaction, so a rollback
 * also undoes the number and codes stay gapless in practice (BFR-10). The
 * upsert is a single statement, which is what makes it safe under concurrency.
 */
export async function issueCode(
  tx: Prisma.TransactionClient,
  prefix: CodePrefix,
  now: Date = new Date(),
): Promise<string> {
  const year = now.getUTCFullYear();
  const key = `${prefix}-${year}`;

  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${key}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"
  `;

  const value = rows[0]?.value;
  if (value === undefined) {
    throw new Error(`Counter ${key} returned no value`);
  }

  return `${prefix}-${year}-${String(value).padStart(4, '0')}`;
}
