import type { Role } from "@erp/api/contracts";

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
    ROUTES.COMPONENTS,
    `${ROUTES.COMPONENTS}/*`,
    ROUTES.CATEGORIES,
    ROUTES.MANUFACTURERS,
    ROUTES.SUPPLIERS,
    `${ROUTES.SUPPLIERS}/*`,
    ROUTES.DISTRIBUTORS,
    `${ROUTES.DISTRIBUTORS}/*`,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
    ROUTES.DELIVERIES,
    `${ROUTES.DELIVERIES}/*`,
    ROUTES.STOCK,
    `${ROUTES.STOCK}/*`,
    ROUTES.PRODUCTION,
    `${ROUTES.PRODUCTION}/*`,
    ROUTES.SHIPMENTS,
    `${ROUTES.SHIPMENTS}/*`,
    ROUTES.TRACE,
  ],
  PRODUCTION: [
    ROUTES.DASHBOARD,
    ROUTES.COMPONENTS,
    `${ROUTES.COMPONENTS}/*`,
    ROUTES.CATEGORIES,
    ROUTES.MANUFACTURERS,
    ROUTES.DISTRIBUTORS,
    `${ROUTES.DISTRIBUTORS}/*`,
    ROUTES.PRODUCTS,
    `${ROUTES.PRODUCTS}/*`,
    ROUTES.STOCK,
    `${ROUTES.STOCK}/*`,
    ROUTES.PRODUCTION,
    `${ROUTES.PRODUCTION}/*`,
    ROUTES.SHIPMENTS,
    `${ROUTES.SHIPMENTS}/*`,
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
