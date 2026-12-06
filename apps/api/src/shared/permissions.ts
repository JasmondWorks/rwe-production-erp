import type { Role } from './schemas.js';

/**
 * The FRD section 2 permission matrix, in one place so a change is one edit.
 * Routes reference these tuples rather than spelling out role lists inline.
 */
export const PERMISSIONS = {
  MANAGE_USERS: ['ADMIN'],

  VIEW_SUPPLIERS: ['ADMIN', 'STORE'],
  MANAGE_SUPPLIERS: ['ADMIN', 'STORE'],
  VIEW_DISTRIBUTORS: ['ADMIN', 'STORE', 'PRODUCTION'],
  MANAGE_DISTRIBUTORS: ['ADMIN', 'STORE'],
  VIEW_COMPONENTS: ['ADMIN', 'STORE', 'PRODUCTION'],
  MANAGE_COMPONENTS: ['ADMIN', 'STORE'],
  VIEW_PRODUCTS: ['ADMIN', 'STORE', 'PRODUCTION'],
  MANAGE_PRODUCTS: ['ADMIN'],

  RECEIPTS: ['ADMIN', 'STORE'],
  VIEW_STOCK: ['ADMIN', 'STORE', 'PRODUCTION'],
  COMPONENT_ADJUSTMENTS: ['ADMIN', 'STORE'],
  FINISHED_ADJUSTMENTS: ['ADMIN', 'PRODUCTION'],

  VIEW_BATCHES: ['ADMIN', 'STORE', 'PRODUCTION'],
  MANAGE_BATCHES: ['ADMIN', 'PRODUCTION'],
  VIEW_SHIPMENTS: ['ADMIN', 'STORE', 'PRODUCTION'],
  CREATE_SHIPMENTS: ['ADMIN', 'PRODUCTION'],

  TRACE: ['ADMIN', 'STORE', 'PRODUCTION'],
  DASHBOARD: ['ADMIN', 'STORE', 'PRODUCTION'],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;
