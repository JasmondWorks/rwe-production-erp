import { NextResponse, type NextRequest } from 'next/server';

import { AUTH_ROUTES, PUBLIC_ROUTES, ROUTES } from '@/shared/config/routes';
import { canAccess, isUserRole } from '@/shared/config/roles';
import { COOKIE_NAMES } from '@/shared/constants';

/**
 * Next.js proxy (formerly middleware). Reads cookies only — never makes API
 * calls. Role logic lives in shared/config/roles.ts.
 */
export default function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const cookies = request.cookies;

  const isAuthenticated = cookies.has(COOKIE_NAMES.SESSION);
  const role = cookies.get(COOKIE_NAMES.ROLE)?.value;
  const onboardingComplete =
    cookies.get(COOKIE_NAMES.ONBOARDING_COMPLETE)?.value === 'true';

  const isPublicRoute = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));

  // 1. Unauthenticated on a protected route
  if (!isAuthenticated && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = ROUTES.LOGIN;
    url.search = '';
    url.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(url);
  }

  // 2. Authenticated on a public auth route
  if (isAuthenticated && AUTH_ROUTES.some((route) => pathname.startsWith(route))) {
    return redirectTo(request, ROUTES.DASHBOARD);
  }

  // 3. Authenticated but onboarding incomplete
  if (
    isAuthenticated &&
    !onboardingComplete &&
    !pathname.startsWith(ROUTES.ONBOARDING)
  ) {
    return redirectTo(request, ROUTES.ONBOARDING);
  }

  // 4. Authenticated but role not allowed here
  if (isAuthenticated && !isRoleExempt(pathname)) {
    if (!isUserRole(role) || !canAccess(role, pathname)) {
      return redirectTo(request, ROUTES.FORBIDDEN);
    }
  }

  return NextResponse.next();
}

/** Routes every authenticated user may reach regardless of role. */
const ROLE_EXEMPT_ROUTES: readonly string[] = [
  ROUTES.ONBOARDING,
  ROUTES.FORBIDDEN,
];

function isRoleExempt(pathname: string): boolean {
  if (pathname === ROUTES.HOME) return true;
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) return true;
  return ROLE_EXEMPT_ROUTES.some((route) => pathname.startsWith(route));
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
