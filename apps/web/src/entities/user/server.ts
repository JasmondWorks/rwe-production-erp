import 'server-only';

/**
 * Server-only surface of the user entity. Kept out of index.ts because that
 * barrel is imported by client components, which would otherwise pull
 * next/headers into the browser bundle.
 */
export { getCurrentUser, requireUser, requireRole } from './api/currentUser';
export type { User, Role } from './model/types';
