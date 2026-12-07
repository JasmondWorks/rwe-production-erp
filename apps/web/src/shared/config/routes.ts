export const ROUTES = {
  LOGIN: '/login',
  CHANGE_PASSWORD: '/change-password',

  DASHBOARD: '/',
  COMPONENTS: '/components',
  SUPPLIERS: '/suppliers',
  DISTRIBUTORS: '/distributors',
  PRODUCTS: '/products',
  RECEIPTS: '/receipts',
  STOCK: '/stock',
  FINISHED_STOCK: '/stock/finished',
  BATCHES: '/batches',
  SHIPMENTS: '/shipments',
  TRACE: '/trace',
  USERS: '/users',

  UNAUTHORIZED: '/unauthorized',

  /** Developer reference for the primitive set. Absent in production. */
  DESIGN: '/design',
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/**
 * Reachable without a session cookie. The design gallery joins this list only
 * outside production, where the page itself 404s.
 */
export const PUBLIC_ROUTES: readonly string[] =
  process.env.NODE_ENV === 'production'
    ? [ROUTES.LOGIN]
    : [ROUTES.LOGIN, ROUTES.DESIGN];

/**
 * Reachable while mustChangePassword is true (FR-AUTH-02/06). Everything else
 * redirects to /change-password.
 */
export const PASSWORD_CHANGE_ALLOWED: readonly string[] = [ROUTES.CHANGE_PASSWORD];
