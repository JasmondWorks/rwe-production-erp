// NOT "use server". See the note below — this is deliberate and load-bearing.
import "server-only";

import { createHash } from "node:crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ApiError } from "./api-error";
import { shouldRedirectToLogin } from "./auth-redirect";
import type { ApiErrorBody } from "@/shared/api/types";

/**
 * The ONLY place HTTP happens. Never a second client, never a bare fetch
 * elsewhere. Need different behaviour? Add an option here.
 *
 * Two deviations from the house apiClient, both documented in CLAUDE.md:
 *
 * 1. `import "server-only"` instead of `"use server"`.
 *
 *    `"use server"` marks every exported function in a module as a Server
 *    Action, i.e. an RPC endpoint reachable from the browser with arbitrary
 *    arguments. For a function whose whole job is "make an authenticated
 *    request to any path with any headers" that is a generic authenticated
 *    proxy: the caller picks the endpoint, the session cookie is attached
 *    automatically, and `skipAuth`/`noRedirect` are theirs to set.
 *
 *    Worse here specifically — this client sets `origin: WEB_ORIGIN` on
 *    mutations, which is exactly the header the API's CSRF check validates. An
 *    exposed forger undermines the control it exists to satisfy.
 *
 *    The skill's own rule is "only Server Actions call it; components call
 *    hooks, hooks call actions". `server-only` enforces that at build time and
 *    costs nothing: both callers are already `"use server"` modules, and a
 *    client-side import now fails the build instead of shipping.
 *
 * 2. This backend issues ONE httpOnly session cookie itself (`erp_session`,
 *    12h, no refresh token — D-08), so there is no token to pluck from a
 *    JSON response and no refresh state machine — but because auth mutations
 *    run inside Next.js Server Actions, any `Set-Cookie` header returned by the
 *    API must be forwarded to the browser via `cookies().set(...)`.
 */

/**
 * Endpoints are built by our own action modules, never by user input — but this
 * is cheap defence in depth against a path that ever becomes caller-influenced.
 * Rejects traversal and anything that could smuggle a query, fragment or
 * userinfo segment past the base URL.
 */
const SAFE_ENDPOINT = /^\/[A-Za-z0-9/_-]*$/;

function assertSafeEndpoint(endpoint: string): void {
  if (!SAFE_ENDPOINT.test(endpoint) || endpoint.includes("..")) {
    throw new ApiError({
      message: `Refusing to request unsafe endpoint: ${endpoint}`,
      code: "INTERNAL_ERROR",
    });
  }
}

/**
 * Headers a caller may set. Everything else — Authorization, cookie, origin,
 * host — is owned by this function, so no caller can override the identity or
 * the CSRF header a request travels with.
 */
const ALLOWED_HEADERS = new Set(["accept", "accept-language", "x-request-id"]);

function pickAllowedHeaders(headers: HeadersInit | undefined): Record<string, string> {
  if (!headers) return {};
  const entries =
    headers instanceof Headers
      ? [...headers.entries()]
      : Array.isArray(headers)
        ? headers
        : Object.entries(headers);

  return Object.fromEntries(
    entries
      .map(([key, value]) => [key.toLowerCase(), value] as const)
      .filter(([key]) => ALLOWED_HEADERS.has(key)),
  );
}

const SESSION_COOKIE = "erp_session";
const REQUEST_TIMEOUT_MS = 30_000;

function baseUrl(): string {
  // Server-side calls go direct to the API; the browser never learns its
  // address because every request is proxied through Next (D-04).
  return process.env.API_INTERNAL_URL ?? "http://localhost:4000";
}

export interface ApiClientOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Only the headers in ALLOWED_HEADERS are honoured. */
  headers?: HeadersInit;
  /** Serialised with URLSearchParams; undefined/null entries are dropped. */
  params?: Record<string, string | number | boolean | undefined | null>;
  /** "A 401 is a valid answer here" — bootstrap reads, explicit handlers. */
  noRedirect?: boolean;
  /**
   * Public endpoints (login). Omits the session cookie, and therefore also
   * suppresses the 401 redirect — see below.
   */
  skipAuth?: boolean;
}

function buildQuery(params?: ApiClientOptions["params"]): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

function parseSetCookie(raw: string): {
  name: string;
  value: string;
  options: Parameters<Awaited<ReturnType<typeof cookies>>["set"]>[2];
} | null {
  const parts = raw.split(";").map((part) => part.trim());
  const [nameValue, ...attrs] = parts;
  if (!nameValue) return null;

  const eqIndex = nameValue.indexOf("=");
  if (eqIndex <= 0) return null;

  const name = nameValue.slice(0, eqIndex);
  const rawValue = nameValue.slice(eqIndex + 1);
  let value = rawValue;
  try {
    value = decodeURIComponent(rawValue);
  } catch {
    // Keep raw value if not valid percent-encoding.
  }

  const options: NonNullable<Parameters<Awaited<ReturnType<typeof cookies>>["set"]>[2]> = {};

  for (const attr of attrs) {
    const attrEq = attr.indexOf("=");
    const key = (attrEq === -1 ? attr : attr.slice(0, attrEq)).toLowerCase();
    const val = attrEq === -1 ? "" : attr.slice(attrEq + 1);

    switch (key) {
      case "path":
        options.path = val;
        break;
      case "domain":
        options.domain = val;
        break;
      case "max-age": {
        const seconds = Number(val);
        if (!Number.isNaN(seconds)) options.maxAge = seconds;
        break;
      }
      case "expires": {
        const date = new Date(val);
        if (!Number.isNaN(date.getTime())) options.expires = date;
        break;
      }
      case "httponly":
        options.httpOnly = true;
        break;
      case "secure":
        options.secure = true;
        break;
      case "samesite": {
        const lower = val.toLowerCase();
        if (lower === "lax" || lower === "strict" || lower === "none") {
          options.sameSite = lower;
        }
        break;
      }
    }
  }

  return { name, value, options };
}

/**
 * Debug-only request/response logging (DEBUG_SESSION=1). Never on by default,
 * and refused outright in production regardless of the env var: it prints
 * request/response bodies to the terminal running the Next.js server — Server
 * Actions execute there, not in the browser, which is why there is otherwise
 * no way to see any of this.
 *
 * The session cookie itself is never printed — only a short, non-reversible
 * fingerprint, so a captured log cannot be replayed as a session.
 */
const DEBUG_SESSION = process.env.DEBUG_SESSION === "1" && process.env.NODE_ENV !== "production";
let debugRequestCounter = 0;
const RULE = "─".repeat(72);

/** Redacts any key that looks like a credential, anywhere in the shape. */
function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, val]) => [
        key,
        /password|token|secret|authorization|cookie|api[_-]?key/i.test(key)
          ? "[redacted]"
          : redactSecrets(val),
      ]),
    );
  }
  return value;
}

/** Pretty-prints a value with every line indented under a label. */
function logBlock(value: unknown): string {
  return JSON.stringify(value, null, 2)
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
}

/** A short, non-reversible stand-in for a credential — enough to correlate log lines, never enough to replay. */
function fingerprint(token: string): string {
  if (token === "(none — request is unauthenticated)") return token;
  return `sha256:${createHash("sha256").update(token).digest("hex").slice(0, 12)}`;
}

function logRequest(id: number, method: string, url: string, token: string, body: unknown): void {
  if (!DEBUG_SESSION) return;
  console.log(
    `\n┌─ #${id} → ${method} ${url}\n${RULE}\n` +
      `  Token: ${fingerprint(token)}\n` +
      `  Body:${body === undefined ? " (none)" : `\n${logBlock(redactSecrets(body))}`}\n` +
      `└${RULE}`,
  );
}

function logResponse(id: number, status: number, statusText: string, body: unknown): void {
  if (!DEBUG_SESSION) return;
  console.log(
    `┌─ #${id} ← ${status} ${statusText}\n${RULE}\n` +
      `  Body:${body === undefined || body === null ? " (none)" : `\n${logBlock(redactSecrets(body))}`}\n` +
      `└${RULE}\n`,
  );
}

async function forwardSetCookies(headers: Headers): Promise<void> {
  const setCookies = headers.getSetCookie?.() ?? [];
  if (setCookies.length === 0) return;

  const cookieStore = await cookies();
  for (const raw of setCookies) {
    const parsed = parseSetCookie(raw);
    if (!parsed) continue;
    cookieStore.set(parsed.name, parsed.value, parsed.options);
  }
}

export async function apiClient<T>(
  endpoint: string,
  options: ApiClientOptions = {},
): Promise<T> {
  // `rest` is deliberately NOT spread into fetch: it would let a caller set
  // redirect/credentials/mode/signal and change the request's security
  // properties. Anything genuinely needed gets an explicit option here.
  const { method = "GET", body, params, noRedirect, skipAuth, headers } = options;

  assertSafeEndpoint(endpoint);

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    ...pickAllowedHeaders(headers),
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
  };

  let token = "(none — request is unauthenticated)";
  if (!skipAuth) {
    const session = (await cookies()).get(SESSION_COOKIE);
    // Forwarding the cookie is what lets a Server Action authenticate without
    // the client passing anything.
    if (session) {
      requestHeaders.cookie = `${SESSION_COOKIE}=${session.value}`;
      token = session.value;
    }
  }

  // The API's Origin check rejects a mutation whose Origin is not WEB_ORIGIN.
  if (method !== "GET" && process.env.WEB_ORIGIN) {
    requestHeaders.origin = process.env.WEB_ORIGIN;
  }

  const url = `${baseUrl()}/api/v1${endpoint}${buildQuery(params)}`;
  const requestId = DEBUG_SESSION ? ++debugRequestCounter : 0;
  logRequest(requestId, method, url, token, isFormData ? "(FormData, not logged)" : body);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: isFormData ? (body as FormData) : body === undefined ? undefined : JSON.stringify(body),
      // Session-scoped data must never land in a shared cache.
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (error) {
    throw new ApiError({
      message:
        error instanceof Error && error.name === "AbortError"
          ? "The server took too long to respond."
          : "No connection to the server.",
      code: "NETWORK_ERROR",
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timeout);
  }

  await forwardSetCookies(response.headers);

  if (response.status === 204) {
    logResponse(requestId, response.status, response.statusText, undefined);
    return undefined as T;
  }

  const payload: unknown = await response.json().catch(() => null);
  logResponse(requestId, response.status, response.statusText, payload);

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | null;
    const code = errorBody?.error?.code ?? "INTERNAL_ERROR";

    /**
     * An expired or revoked session aborts rendering unless the caller opted
     * out, so a bootstrap read can treat 401 as an answer.
     *
     * `skipAuth` implies that opt-out. The request deliberately carried no
     * cookie, so a 401 back from it means "those credentials are wrong", not
     * "your session died" — bouncing to /login would be wrong everywhere and
     * circular on the login page itself. Worse, redirect() works by throwing,
     * so the throw replaced the ApiError and the form rendered the literal
     * string NEXT_REDIRECT instead of "Email or password is incorrect".
     */
    if (shouldRedirectToLogin({ status: response.status, noRedirect, skipAuth })) {
      redirect("/login");
    }

    throw new ApiError({
      message: errorBody?.error?.message ?? response.statusText,
      code,
      status: response.status,
      details: errorBody?.error?.details,
      requestId: errorBody?.error?.requestId,
      responseData: payload,
    });
  }

  return payload as T;
}
