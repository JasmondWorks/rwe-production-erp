import type { Role } from "@erp/contracts";

import { ROUTES } from "./routes";

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Administrator",
  STORE: "Storekeeper",
  PRODUCTION: "Production lead",
};

/**
 * Role → allowed route patterns, supporting `/x/*` and `*`. Mirrors the FRD
 * section 2 matrix.
 *
 * Middleware is a UX gate, not a security boundary — the API authorises every
 * request independently.
 */
export const roleAccessMap: Record<Role, string[]> = {
  ADMIN: ["*"],
  STORE: [
    ROUTES.DASHBOARD,
    ROUTES.INVENTORY,
    `${ROUTES.INVENTORY}/*`,
    ROUTES.SOURCES,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
    ROUTES.PRODUCTION,
    `${ROUTES.PRODUCTION}/*`,
    ROUTES.TRACE,
  ],
  PRODUCTION: [
    ROUTES.DASHBOARD,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
    // Manufacturers are readable by production (FRD VIEW_MANUFACTURERS), and
    // they live under /sources — so the route is allowed and the Suppliers
    // TAB is hidden instead. Suppliers are store/admin only.
    ROUTES.SOURCES,
    // Production reads the shelf but does not log bags onto it, so INVENTORY
    // is listed WITHOUT its children — /inventory/new is intake, a store job.
    ROUTES.INVENTORY,
    ROUTES.PRODUCTION,
    `${ROUTES.PRODUCTION}/*`,
    ROUTES.TRACE,
  ],
};

/** Matches a pattern list, honouring `*` and `/prefix/*`. */
export function roleCanAccess(role: Role, pathname: string): boolean {
  const patterns = roleAccessMap[role];
  if (!patterns) return false;

  return patterns.some((pattern) => {
    if (pattern === "*") return true;
    if (pattern.endsWith("/*")) {
      const prefix = pattern.slice(0, -2);
      return pathname === prefix || pathname.startsWith(`${prefix}/`);
    }
    return pathname === pattern;
  });
}

export type { Role };
