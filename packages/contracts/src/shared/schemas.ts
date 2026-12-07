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
export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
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

export type Role = z.infer<typeof roleEnum>;
