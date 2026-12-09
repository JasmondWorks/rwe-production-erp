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
    ROUTES.SETUP,
    ROUTES.CATEGORIES,
    ROUTES.MANUFACTURERS,
    ROUTES.SUPPLIERS,
    `${ROUTES.SUPPLIERS}/*`,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
    ROUTES.PRODUCTION,
    `${ROUTES.PRODUCTION}/*`,
    ROUTES.TRACE,
  ],
  PRODUCTION: [
    ROUTES.DASHBOARD,
    ROUTES.SETUP,
    ROUTES.CATEGORIES,
    ROUTES.MANUFACTURERS,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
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
