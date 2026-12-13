export const ROUTES = {
  LOGIN: "/login",
  CHANGE_PASSWORD: "/change-password",

  DASHBOARD: "/",

  // The two flows, plus the question they exist to answer.
  INVENTORY: "/inventory",
  INVENTORY_NEW: "/inventory/new",
  PRODUCTION: "/production",
  TRACE: "/trace",

  // Who made a part and who sold it — two tabs under one screen.
  SOURCES: "/sources",
  PRODUCTS: "/products",

  // Administration of WHO uses the system: the header account menu, not nav.
  USERS: "/users",

  UNAUTHORIZED: "/unauthorized",
  DESIGN: "/design",
} as const;

export type Route = (typeof ROUTES)[keyof typeof ROUTES];

/**
 * ROUTES holds PATHS, because roleCanAccess and the middleware match on
 * pathname — a query string in there would never match. Tab links are built
 * here instead.
 */
export const INVENTORY_TABS = {
  BATCHES: ROUTES.INVENTORY,
  COMPONENTS: `${ROUTES.INVENTORY}?tab=components`,
  CATEGORIES: `${ROUTES.INVENTORY}?tab=categories`,
} as const;

export const SOURCE_TABS = {
  SUPPLIERS: ROUTES.SOURCES,
  MANUFACTURERS: `${ROUTES.SOURCES}?tab=manufacturers`,
} as const;

/** Guests only — an authenticated user is bounced to the dashboard. */
export const AUTH_ROUTES: readonly string[] = [ROUTES.LOGIN];

/** Reachable without a session. Exact matches. */
export const PUBLIC_ROUTES: readonly string[] =
  process.env.NODE_ENV === "production"
    ? [ROUTES.LOGIN]
    : [ROUTES.LOGIN, ROUTES.DESIGN];

/** Sections with dynamic children, matched on a path-segment boundary. */
export const PUBLIC_PREFIXES: readonly string[] = [];
