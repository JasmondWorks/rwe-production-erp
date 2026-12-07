import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/shared/config/env';
import { PUBLIC_ROUTES, ROUTES } from '@/shared/config/routes';

/**
 * Next 16's renamed middleware. Runs on the Edge and reads cookies only — it
 * never calls the API.
 *
 * Gating here is coarse on purpose: erp_session is httpOnly, so the only thing
 * visible is whether it exists. Role and mustChangePassword checks happen in
 * the (app) layout, which can call /auth/me, and the API enforces both on every
 * request regardless of what the client believes.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const hasSession = request.cookies.has(SESSION_COOKIE);
  const isPublic = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

  if (!hasSession && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = ROUTES.LOGIN;
    url.search = '';
    url.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // Only the login page bounces a signed-in user away; the design gallery is
  // reachable either way.
  if (hasSession && pathname.startsWith(ROUTES.LOGIN)) {
    const url = request.nextUrl.clone();
    url.pathname = ROUTES.DASHBOARD;
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
