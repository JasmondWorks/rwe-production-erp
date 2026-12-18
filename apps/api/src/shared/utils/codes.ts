import type { Prisma } from '@prisma/client';

import { sequenceSuffix } from '../production/allocation.js';

/**
 * Human-recognisable code prefixes.
 *
 * `CB` codes are PRINTED AND PHYSICALLY ATTACHED to bags, so they must be
 * short, unambiguous and obvious at a glance on a shelf. The others follow the
 * same shape for consistency.
 */
export const CODE_PREFIX = {
  COMPONENT_BATCH: 'CB',
  RECEIVED_SHIPMENT: 'RS',
  PRODUCTION_BATCH: 'PB',
  /**
   * A bridging bag. Its own prefix rather than another `CB` because what the
   * floor must know on sight is that this bag holds exactly one unit's worth,
   * mixes two sources, and is used whole and immediately.
   */
  ROLL_OVER: 'RO',
  PRODUCT: 'PR',
} as const;

export type CodePrefix = (typeof CODE_PREFIX)[keyof typeof CODE_PREFIX];

/**
 * Issues the next code for a prefix and year, e.g. CB-2026-0042.
 *
 * The counter is incremented inside the caller's transaction, so a rollback
 * also undoes the number and codes stay gapless in practice. The upsert is a
 * single statement, which is what makes it safe under concurrency.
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
  if (value === undefined) throw new Error(`Counter ${key} returned no value`);

  return `${prefix}-${year}-${String(value).padStart(4, '0')}`;
}

/**
 * Issues several codes of the same prefix in one round trip.
 *
 * A delivery of 30 bags would otherwise do 30 sequential upserts inside the
 * transaction, holding the counter row far longer than necessary.
 */
export async function issueCodes(
  tx: Prisma.TransactionClient,
  prefix: CodePrefix,
  count: number,
  now: Date = new Date(),
): Promise<string[]> {
  if (count <= 0) return [];

  const year = now.getUTCFullYear();
  const key = `${prefix}-${year}`;

  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${key}, ${count})
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + ${count}
    RETURNING "value"
  `;

  const last = rows[0]?.value;
  if (last === undefined) throw new Error(`Counter ${key} returned no value`);

  // The upsert returns the value AFTER adding `count`, so the block issued is
  // (last - count + 1) .. last.
  const first = last - count + 1;
  return Array.from(
    { length: count },
    (_, index) => `${prefix}-${year}-${String(first + index).padStart(4, '0')}`,
  );
}

/**
 * A sub-batch code derives from its run: PB-2026-0007-A, -B, -C.
 *
 * Deriving rather than issuing independently means the printed identity on a
 * finished unit shows its lineage without a lookup.
 */
export function subBatchCode(productionBatchCode: string, sequence: number): string {
  return `${productionBatchCode}-${sequenceSuffix(sequence)}`;
}
