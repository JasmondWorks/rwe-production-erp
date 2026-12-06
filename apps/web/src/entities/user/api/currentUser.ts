import 'server-only';

import { redirect } from 'next/navigation';

import { ApiError } from '@/shared/api/api-error';
import { serverApi } from '@/shared/api/server-client';
import { ROUTES } from '@/shared/config/routes';

import { sessionUserPayload, type Role, type User } from '../model/types';

/**
 * Server-side session resolution for layouts and pages. Middleware has already
 * confirmed a cookie exists; this confirms it is still valid and surfaces the
 * role and mustChangePassword flag.
 */
export async function getCurrentUser(): Promise<User | null> {
  try {
    const payload = await serverApi('/auth/me', sessionUserPayload);
    return payload.user;
  } catch (error) {
    if (ApiError.isApiError(error) && error.status === 401) return null;
    throw error;
  }
}

/** Redirects to login on 401 and to change-password while the gate is up. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) redirect(ROUTES.LOGIN);
  if (user.mustChangePassword) redirect(ROUTES.CHANGE_PASSWORD);
  return user;
}

/** Page-level role guard, matching the FRD permission matrix. */
export async function requireRole(...roles: Role[]): Promise<User> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect(ROUTES.UNAUTHORIZED);
  return user;
}
