import type { Role, UserResponse } from "@erp/api/contracts";

/**
 * What the entity IS. Hand-written against the API's contract types, which the
 * API re-exports from its own DTOs so both sides agree.
 */
export type User = UserResponse;
export type { Role };

export interface SessionUser {
  user: User;
}
