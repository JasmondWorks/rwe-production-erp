/**
 * In-memory access token store. Never localStorage, sessionStorage or cookies —
 * the refresh token lives in an httpOnly cookie owned by the backend, and this
 * value is intentionally cleared on every page refresh.
 */
let accessToken: string | null = null;

export const tokenManager = {
  get(): string | null {
    return accessToken;
  },
  set(token: string): void {
    accessToken = token;
  },
  clear(): void {
    accessToken = null;
  },
  has(): boolean {
    return accessToken !== null;
  },
};
