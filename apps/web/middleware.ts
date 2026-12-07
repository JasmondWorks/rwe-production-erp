import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/shared/config";
import {
  AUTH_ROUTES,
  PUBLIC_PREFIXES,
  PUBLIC_ROUTES,
  ROUTES,
} from "@/shared/config/routes";

/**
 * Edge route gating. Reads cookies only — it never calls the API.
 *
 * The session cookie is httpOnly and carries no readable claims, so this gate
 * can only see WHETHER a session exists. Role and mustChangePassword gating
 * happens in the (in-app) layout, which can await /auth/me, and the API
 * authorises every request independently.
 *
 * Middleware is a UX gate, not a security boundary.
 */
export default function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // 1. Bypass internals and anything that looks like a file.
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  // 2. Normalise before matching, or `/users/` misses every exact-match rule.
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;

  const hasSession = request.cookies.has(SESSION_COOKIE);

  const isAuthRoute = AUTH_ROUTES.includes(path);
  const isPublic =
    PUBLIC_ROUTES.includes(path) ||
    // Prefixes match on a segment boundary, so /blog allows /blog/x but
    // never /blogger.
    PUBLIC_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

  // 3. Auth routes are for guests only.
  if (isAuthRoute && hasSession) {
    return redirectTo(request, ROUTES.DASHBOARD);
  }

  // 4. Public routes need no session.
  if (isPublic) return NextResponse.next();

  // 5. No session on a protected route — remember where they were going.
  if (!hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = ROUTES.LOGIN;
    url.search = "";
    url.searchParams.set("next", `${path}${search}`);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
