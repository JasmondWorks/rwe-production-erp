export const ROUTES = {
  HOME: '/',

  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',

  ONBOARDING: '/onboarding',
  DASHBOARD: '/dashboard',
  SETTINGS: '/dashboard/settings',

  FORBIDDEN: '/403',
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/** Routes reachable without a session. */
export const PUBLIC_ROUTES: readonly string[] = [
  ROUTES.LOGIN,
  ROUTES.REGISTER,
  ROUTES.FORGOT_PASSWORD,
];

/** Public routes an authenticated user should be bounced away from. */
export const AUTH_ROUTES: readonly string[] = [
  ROUTES.LOGIN,
  ROUTES.REGISTER,
  ROUTES.FORGOT_PASSWORD,
];
