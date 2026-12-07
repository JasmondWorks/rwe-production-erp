import type { Role, UserResponse } from "@erp/api/contracts";

/**
 * The session identity. Sourced from the API's own contract types so both
 * sides agree on the shape.
 */
export type SessionUser = UserResponse;
export type { Role };
