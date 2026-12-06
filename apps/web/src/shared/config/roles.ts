import type { Role } from '@erp/api/contracts';

import { ROUTES } from './routes';

export const ROLES: Record<Role, Role> = {
  ADMIN: 'ADMIN',
  STORE: 'STORE',
  PRODUCTION: 'PRODUCTION',
};

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrator',
  STORE: 'Storekeeper',
  PRODUCTION: 'Production lead',
};

const ALL: readonly Role[] = ['ADMIN', 'STORE', 'PRODUCTION'];

/**
 * Which roles may *see* each route, mirroring the FRD section 2 matrix. This is
 * a UI hint for navigation and page guards only — the API enforces permissions
 * on every request regardless of what the client believes.
 */
export const ROUTE_ROLES: Record<string, readonly Role[]> = {
  [ROUTES.DASHBOARD]: ALL,
  [ROUTES.COMPONENTS]: ALL,
  [ROUTES.SUPPLIERS]: ['ADMIN', 'STORE'],
  [ROUTES.DISTRIBUTORS]: ALL,
  [ROUTES.PRODUCTS]: ALL,
  [ROUTES.RECEIPTS]: ['ADMIN', 'STORE'],
  [ROUTES.STOCK]: ALL,
  [ROUTES.BATCHES]: ALL,
  [ROUTES.SHIPMENTS]: ALL,
  [ROUTES.TRACE]: ALL,
  [ROUTES.USERS]: ['ADMIN'],
};

export function canViewRoute(role: Role, pathname: string): boolean {
  const match = Object.keys(ROUTE_ROLES)
    .filter((route) => route === '/' ? pathname === '/' : pathname.startsWith(route))
    .sort((a, b) => b.length - a.length)[0];

  if (!match) return true;
  return ROUTE_ROLES[match]?.includes(role) ?? false;
}

export type { Role };
