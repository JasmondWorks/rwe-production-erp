/**
 * Should a 401 bounce the user to /login?
 *
 * Extracted from api-client.ts so it can be tested directly: that module is
 * `server-only` and cannot be imported into jsdom, which otherwise forces
 * tests to restate the rule and assert against a copy of it.
 */
export function shouldRedirectToLogin(options: {
  status: number;
  /** The caller handles 401 itself — bootstrap reads, explicit handlers. */
  noRedirect?: boolean;
  /** The request deliberately carried no session cookie. */
  skipAuth?: boolean;
}): boolean {
  if (options.status !== 401) return false;
  if (options.noRedirect) return false;

  /**
   * A request that sent no cookie cannot have had a session expire, so its
   * 401 means "those credentials are wrong" and belongs to the caller as an
   * error. Redirecting would also be circular on the login page itself.
   */
  if (options.skipAuth) return false;

  return true;
}
