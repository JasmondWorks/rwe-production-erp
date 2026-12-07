export const ROUTES = {
  LOGIN: "/login",
  CHANGE_PASSWORD: "/change-password",

  DASHBOARD: "/",
  COMPONENTS: "/components",
  CATEGORIES: "/categories",
  MANUFACTURERS: "/manufacturers",
  SUPPLIERS: "/suppliers",
  DISTRIBUTORS: "/distributors",
  PRODUCTS: "/products",
  DELIVERIES: "/deliveries",
  STOCK: "/stock",
  PRODUCTION: "/production",
  SHIPMENTS: "/shipments",
  TRACE: "/trace",
  USERS: "/users",

  UNAUTHORIZED: "/unauthorized",
  DESIGN: "/design",
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/** Guests only — an authenticated user is bounced to the dashboard. */
export const AUTH_ROUTES: readonly string[] = [ROUTES.LOGIN];

/** Reachable without a session. Exact matches. */
export const PUBLIC_ROUTES: readonly string[] =
  process.env.NODE_ENV === "production"
    ? [ROUTES.LOGIN]
    : [ROUTES.LOGIN, ROUTES.DESIGN];

/** Sections with dynamic children, matched on a path-segment boundary. */
export const PUBLIC_PREFIXES: readonly string[] = [];
