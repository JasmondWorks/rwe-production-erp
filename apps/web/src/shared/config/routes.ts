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
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/** Reachable without a session cookie. */
export const PUBLIC_ROUTES: readonly string[] = [ROUTES.LOGIN];

/**
 * Reachable while mustChangePassword is true (FR-AUTH-02/06). Everything else
 * redirects to /change-password.
 */
export const PASSWORD_CHANGE_ALLOWED: readonly string[] = [ROUTES.CHANGE_PASSWORD];
