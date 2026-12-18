import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),

  DATABASE_URL: z.string().min(1),

  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters'),

  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),

  WEB_ORIGIN: z.string().url(),

  /**
   * Seed-only, and deliberately NOT strength-checked here: these are read by
   * one script, so refusing to boot the whole API over a weak dev seed
   * password is the wrong trade. prisma/seed.ts enforces the minimum length
   * where it actually matters.
   */
  SEED_ADMIN_EMAIL: z.string().optional(),
  SEED_ADMIN_PASSWORD: z.string().optional(),

  /**
   * Mouser Search API key, for looking a part up by number instead of typing
   * its ratings in.
   *
   * OPTIONAL on purpose. Lookup is a convenience laid over composing a
   * component by hand, and receiving a delivery must never depend on a third
   * party being reachable — without a key the endpoint reports itself
   * unavailable and the UI simply does not offer it.
   */
  MOUSER_SEARCH_API_KEY: z.string().optional(),

  /**
   * Daily low-stock digest email, OPTIONAL on the same principle as the
   * Mouser key above: nothing here blocks the two core flows, so a missing
   * SMTP config just means the digest never schedules rather than the API
   * failing to boot.
   *
   * All five of SMTP_HOST/PORT/USER/PASS/FROM and LOW_STOCK_ALERT_EMAILS
   * must be set for the digest to run; `notifications.ts` checks that at
   * startup, not here, since "some but not all set" is a config mistake
   * worth logging loudly rather than a silent partial feature.
   */
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),
  /** Comma-separated recipient list for the low-stock digest. */
  LOW_STOCK_ALERT_EMAILS: z.string().optional(),
  /** UTC hour (0-23) the daily digest runs at. */
  LOW_STOCK_ALERT_HOUR: z.coerce.number().int().min(0).max(23).default(7),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast at boot rather than surfacing `undefined` inside a request.
  console.error('Invalid environment configuration:');
  console.error(z.prettifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';

/** Session cookie contract shared by login, logout and authenticate. */
export const SESSION_COOKIE = 'erp_session';
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
