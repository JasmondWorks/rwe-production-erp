"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { ApiError } from "./api-error";
import type { ApiErrorBody } from "@/shared/api/types";

/**
 * The ONLY place HTTP happens. Never a second client, never a bare fetch
 * elsewhere. Need different behaviour? Add an option here.
 *
 * Deviation from the house apiClient, documented in CLAUDE.md: this project's
 * backend issues ONE httpOnly session cookie itself (`erp_session`, 12h, no
 * refresh token — System Design D-08), so there is no token to pluck out of a
 * response, no cookie for this client to write, and no refresh state machine.
 * What remains is the part that matters: one caller, cookie forwarding so
 * Server Actions authenticate, and one normalised error shape.
 */

const SESSION_COOKIE = "erp_session";
const REQUEST_TIMEOUT_MS = 30_000;

function baseUrl(): string {
  // Server-side calls go direct to the API; the browser never learns its
  // address because every request is proxied through Next (D-04).
  return process.env.API_INTERNAL_URL ?? "http://localhost:4000";
}

export interface ApiClientOptions extends Omit<RequestInit, "body"> {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Serialised with URLSearchParams; undefined/null entries are dropped. */
  params?: Record<string, string | number | boolean | undefined | null>;
  /** "A 401 is a valid answer here" — bootstrap reads, explicit handlers. */
  noRedirect?: boolean;
  /** Public endpoints (login). Omits the session cookie. */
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

export async function apiClient<T>(
  endpoint: string,
  options: ApiClientOptions = {},
): Promise<T> {
  const { method = "GET", body, params, noRedirect, skipAuth, headers, ...rest } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(headers as Record<string, string> | undefined),
  };

  if (!skipAuth) {
    const session = (await cookies()).get(SESSION_COOKIE);
    // Forwarding the cookie is what lets a Server Action authenticate without
    // the client passing anything.
    if (session) requestHeaders.cookie = `${SESSION_COOKIE}=${session.value}`;
  }

  // The API's Origin check rejects a mutation whose Origin is not WEB_ORIGIN.
  if (method !== "GET" && process.env.WEB_ORIGIN) {
    requestHeaders.origin = process.env.WEB_ORIGIN;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}/api/v1${endpoint}${buildQuery(params)}`, {
      ...rest,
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

  if (response.status === 204) return undefined as T;

  const payload: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | null;
    const code = errorBody?.error?.code ?? "INTERNAL_ERROR";

    // An expired or revoked session aborts rendering unless the caller opted
    // out, so a bootstrap read can treat 401 as an answer.
    if (response.status === 401 && !noRedirect) {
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
