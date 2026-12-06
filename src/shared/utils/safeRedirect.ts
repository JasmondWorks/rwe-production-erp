/**
 * Resolves an untrusted `?next=` value to a same-origin path, falling back when
 * it points anywhere else. Blocks absolute URLs, protocol-relative `//host`,
 * and backslash variants browsers normalise to `//`.
 */
export function toSafeRedirect(raw: string | null, fallback: string): string {
  if (!raw) return fallback;

  const origin =
    typeof window === 'undefined' ? 'http://localhost' : window.location.origin;

  let url: URL;
  try {
    url = new URL(raw, origin);
  } catch {
    return fallback;
  }

  if (url.origin !== origin) return fallback;

  const path = `${url.pathname}${url.search}${url.hash}`;
  return path.startsWith('/') && !path.startsWith('//') ? path : fallback;
}
