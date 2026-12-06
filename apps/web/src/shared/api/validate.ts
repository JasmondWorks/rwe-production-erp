import type { ZodType } from 'zod';

/**
 * Validate but don't throw. A schema mismatch in production should warn the
 * developer, not blank the screen — the UI renders whatever the API sent.
 */
export function validate<T>(schema: ZodType<T>, data: unknown, context?: string): T {
  const result = schema.safeParse(data);

  if (!result.success) {
    if (process.env.NODE_ENV !== 'production') {
      console.warn(
        `[${context ?? 'api'}] Schema drift:`,
        result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      );
    }
    return data as T;
  }

  return result.data;
}
