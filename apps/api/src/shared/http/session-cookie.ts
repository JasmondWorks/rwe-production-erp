import type { CookieOptions, Response } from 'express';

import { SESSION_COOKIE, SESSION_TTL_SECONDS, env } from '../../config/env.js';

/**
 * SameSite=Lax is safe here because the browser only ever talks to the web
 * origin — Next.js rewrites /api/v1/* to Express, so the cookie is first-party
 * (D-04). COOKIE_SECURE stays false until TLS terminates in front of the app.
 */
function cookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: 'lax',
    path: '/',
  };
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(),
    maxAge: SESSION_TTL_SECONDS * 1000,
  });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}
