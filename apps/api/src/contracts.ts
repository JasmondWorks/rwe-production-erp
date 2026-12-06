/**
 * The web app's single import point for request and response schemas, so both
 * sides validate identically (System Design Document section 9).
 *
 * Only Zod schemas and inferred types may be re-exported here — never a
 * service, repository or anything that imports Prisma, or the browser bundle
 * will try to pull in the database client.
 */

export {
  loginBody,
  changePasswordBody,
  userResponse,
  loginResponse,
  type LoginBody,
  type ChangePasswordBody,
  type UserResponse,
  type LoginResponse,
} from './modules/auth/dtos/index.js';

export {
  createUserBody,
  updateUserBody,
  listUsersQuery,
  createUserResponse,
  resetPasswordResponse,
  type CreateUserBody,
  type UpdateUserBody,
  type ListUsersQuery,
  type CreateUserResponse,
  type ResetPasswordResponse,
} from './modules/users/dtos/index.js';

export {
  id,
  idParam,
  dt,
  qty,
  nonNegQty,
  sku,
  email,
  roleEnum,
  pageQuery,
  sortDir,
  type Role,
} from './shared/schemas.js';

export { PERMISSIONS, type Permission } from './shared/permissions.js';
