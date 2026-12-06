/**
 * Public, browser-visible configuration. The API base is a relative path
 * because Next.js rewrites /api/v1/* to Express — the browser never learns the
 * API's address (D-04).
 */
export const API_BASE_PATH = '/api/v1';

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? 'Electronics ERP';

/** Server-only: where server components reach the API directly. */
export function apiInternalUrl(): string {
  return process.env.API_INTERNAL_URL ?? 'http://localhost:4000';
}

/** Set by Express, httpOnly, never read by JavaScript — only its presence. */
export const SESSION_COOKIE = 'erp_session';
