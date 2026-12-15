import { z } from 'zod';

export const id = z.string().uuid();
export const idParam = z.object({ id });
export const dt = z.string().datetime();
export const qty = z.number().int().positive().max(1_000_000_000);
export const nonNegQty = z.number().int().min(0).max(1_000_000_000);
export const text = (max = 255) => z.string().trim().min(1).max(max);
export const optionalText = (max = 1000) => z.string().trim().max(max).optional();
export const sku = z
  .string()
  .trim()
  .toUpperCase()
  .regex(
    /^[A-Z0-9][A-Z0-9._-]{1,39}$/,
    'Use 2 to 40 letters, digits, dot, dash or underscore',
  );
export const email = z.string().trim().toLowerCase().email().max(255);
export const roleEnum = z.enum(['ADMIN', 'STORE', 'PRODUCTION']);
export const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true');
/**
 * The most rows one list request may ask for.
 *
 * Exported because the UI needs the same number: a picker that wants "all of
 * them" has to ask for exactly this, and asking for more is a 400 that renders
 * as a silently empty dropdown. One constant means the two cannot drift.
 */
/**
 * The API's hard page cap, and therefore the most a picker may ask for.
 * Raised from 100 to 500 because six pickers load a whole list at once and
 * were failing pageQuery validation with a 400, rendering as empty dropdowns.
 */
export const PAGE_LIMIT_MAX = 500;

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  // Pickers load a whole list at once; a lower cap rejects them with a 400.
  // shared/api/picker-limit.ts pins PICKER_LIMIT to this exact number.
  limit: z.coerce.number().int().min(1).max(PAGE_LIMIT_MAX).default(20),
});
export const dateRangeQuery = z.object({
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});
export const sortDir = z.enum(['asc', 'desc']).default('asc');

/** 1 minute of clock skew tolerated. */
export const notFuture = (d: Date) => d.getTime() <= Date.now() + 60_000;
export const uniqueBy =
  <T>(pick: (v: T) => string) =>
  (a: T[]) =>
    new Set(a.map(pick)).size === a.length;
export const nonEmptyObject = (v: object) => Object.keys(v).length > 0;

/**
 * A reference to a master-data party that may not exist yet.
 *
 * Intake happens with a bag in hand, and a manufacturer missing from the list
 * must not stop the person logging it — so `{ name }` creates the entity on
 * the spot while `{ id }` picks an existing one. Both end up as a real row
 * with a real id, because a finished unit has to trace back to a party, not
 * to a string typed on a form.
 */
export const partyRef = z.union([
  z.object({ id }).strict(),
  z.object({ name: text(160) }).strict(),
]);

/**
 * Where something physically sits: rack > location > bin.
 *
 * A location is within a rack and a bin is within a location, so a narrower
 * level is meaningless without the wider one. The three travel together —
 * sending any of them REPLACES the whole placement, and a blank means "unset".
 */
const slot = z.string().trim().toUpperCase().max(40).optional();
export const placementFields = { rack: slot, location: slot, bin: slot };
export const placementResponse = {
  rack: z.string().nullable(),
  location: z.string().nullable(),
  bin: z.string().nullable(),
};

export const isNestedPlacement = (v: {
  rack?: string | undefined;
  location?: string | undefined;
  bin?: string | undefined;
}) => (!v.location || Boolean(v.rack)) && (!v.bin || Boolean(v.location));
export const placementRule = {
  path: ['rack'],
  message: 'A bin needs its location, and a location needs its rack',
};

export type PartyRef = z.infer<typeof partyRef>;

export type Role = z.infer<typeof roleEnum>;
