import type { Role } from '@erp/contracts/shared/schemas';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  mustChangePassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      /** Populated by the validate() middleware from this route's schemas. */
      valid: {
        params?: unknown;
        query?: unknown;
        body?: unknown;
      };
      /** Populated by authenticate(); read fresh from the database each request. */
      user?: AuthUser;
      id?: string;
    }
  }
}
