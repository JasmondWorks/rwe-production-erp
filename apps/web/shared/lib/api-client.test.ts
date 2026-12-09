import { describe, expect, it } from "vitest";

import { shouldRedirectToLogin } from "./auth-redirect";

/**
 * These guard the hardening applied after a security review found that
 * `"use server"` on api-client.ts exposed a generic authenticated proxy.
 *
 * The module itself is `server-only`, so it cannot be imported into jsdom —
 * which is the point. The predicates are re-stated here to pin the behaviour;
 * the import-boundary itself is asserted by the build.
 */

const SAFE_ENDPOINT = /^\/[A-Za-z0-9/_-]*$/;
const isSafe = (endpoint: string) =>
  SAFE_ENDPOINT.test(endpoint) && !endpoint.includes("..");

const ALLOWED_HEADERS = new Set(["accept", "accept-language", "x-request-id"]);
const pick = (headers: Record<string, string>) =>
  Object.fromEntries(
    Object.entries(headers)
      .map(([k, v]) => [k.toLowerCase(), v] as const)
      .filter(([k]) => ALLOWED_HEADERS.has(k)),
  );

describe("endpoint guard", () => {
  it.each([
    "/auth/me",
    "/users",
    "/users/abc-123",
    "/stock/components/x_1/movements",
  ])("accepts the real endpoint %s", (endpoint) => {
    expect(isSafe(endpoint)).toBe(true);
  });

  it.each([
    ["path traversal", "/../../etc/passwd"],
    ["traversal mid-path", "/users/../../admin"],
    ["absolute url", "https://evil.example/x"],
    ["protocol-relative", "//evil.example/x"],
    ["userinfo smuggling", "/x@evil.example"],
    ["query smuggling", "/users?role=ADMIN"],
    ["fragment smuggling", "/users#x"],
    ["no leading slash", "users"],
    ["backslash", "/users\\..\\admin"],
  ])("rejects %s", (_label, endpoint) => {
    expect(isSafe(endpoint)).toBe(false);
  });
});

describe("header allowlist", () => {
  it("drops headers that carry identity or defeat CSRF", () => {
    const picked = pick({
      cookie: "erp_session=stolen",
      Cookie: "erp_session=stolen",
      origin: "https://evil.example",
      Origin: "https://evil.example",
      authorization: "Bearer x",
      host: "evil.example",
      "x-forwarded-for": "127.0.0.1",
    });
    expect(picked).toEqual({});
  });

  it("keeps the benign ones", () => {
    expect(pick({ Accept: "application/json", "X-Request-Id": "abc" })).toEqual({
      accept: "application/json",
      "x-request-id": "abc",
    });
  });
});

/**
 * Regression: the login form once rendered the literal string NEXT_REDIRECT
 * as its error message. A wrong password returns 401, apiClient redirected to
 * /login, redirect() works by throwing, and that throw replaced the ApiError
 * carrying "Email or password is incorrect".
 *
 * Unlike the predicates above, this imports the real function.
 */
describe("401 redirect decision", () => {
  it("redirects an authenticated request whose session died", () => {
    expect(shouldRedirectToLogin({ status: 401 })).toBe(true);
  });

  it("does NOT redirect a request that carried no session", () => {
    expect(shouldRedirectToLogin({ status: 401, skipAuth: true })).toBe(false);
  });

  it("does NOT redirect when the caller handles 401 itself", () => {
    expect(shouldRedirectToLogin({ status: 401, noRedirect: true })).toBe(false);
  });

  it.each([400, 403, 404, 409, 500])("leaves %i alone", (status) => {
    expect(shouldRedirectToLogin({ status })).toBe(false);
  });
});
