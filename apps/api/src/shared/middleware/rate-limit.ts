// Named import, not the default: express-rate-limit is a dual ESM/CJS package
// and how its default export is modelled depends on which of its three
// declaration files the compiler picks. `rateLimit` is the same function and
// resolves identically under both. Same reason as the helmet note in app.ts.
import { ipKeyGenerator, rateLimit, type Options } from 'express-rate-limit';

import { isTest } from '../../config/env.js';

const shared: Partial<Options> = {
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => isTest,
  handler: (_req, res) => {
    res.status(429).json({
      error: {
        code: 'TOO_MANY_REQUESTS',
        message: 'Too many attempts. Try again later.',
        requestId: 'rate-limited',
      },
    });
  },
};

/**
 * 10 attempts per 15 minutes, keyed on IP *and* submitted email (FR-AUTH-12),
 * so one noisy office IP cannot lock out every account behind it and a single
 * account cannot be sprayed from one address.
 */
export const loginRateLimit = rateLimit({
  ...shared,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  keyGenerator: (req) => {
    const body = req.body as { email?: unknown } | undefined;
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const ip = req.ip ? ipKeyGenerator(req.ip) : 'unknown';
    return `${ip}|${email}`;
  },
});

/** Broad ceiling so a loop in a client cannot saturate the instance. */
export const globalRateLimit = rateLimit({
  ...shared,
  windowMs: 60 * 1000,
  limit: 600,
});
