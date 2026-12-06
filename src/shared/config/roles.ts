import { ROUTES } from './routes';

export const UserRole = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  STAFF: 'STAFF',
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

/**
 * Route prefixes each role may access. Middleware reads this map — never
 * define role logic inside middleware.ts.
 */
export const ROLE_ACCESS: Record<UserRole, readonly string[]> = {
  [UserRole.ADMIN]: [ROUTES.DASHBOARD],
  [UserRole.MANAGER]: [ROUTES.DASHBOARD],
  [UserRole.STAFF]: [ROUTES.DASHBOARD],
};

export function canAccess(role: UserRole, pathname: string): boolean {
  const allowed = ROLE_ACCESS[role];
  if (!allowed) return false;
  return allowed.some((prefix) => pathname.startsWith(prefix));
}

export function isUserRole(value: string | undefined): value is UserRole {
  return value !== undefined && value in ROLE_ACCESS;
}
