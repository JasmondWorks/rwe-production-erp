/**
 * The API's Zod DTOs are the single source of truth for request shapes, so
 * forms validate exactly what the server will accept. No "use client" or
 * "use server" — this runs on both sides.
 */
export {
  loginBody as loginSchema,
  changePasswordBody as changePasswordSchema,
  createUserBody as createUserSchema,
  updateUserBody as updateUserSchema,
  listUsersQuery,
  roleEnum,
} from "@erp/api/contracts";

export type {
  LoginBody as LoginValues,
  ChangePasswordBody as ChangePasswordValues,
  CreateUserBody as CreateUserValues,
  UpdateUserBody as UpdateUserValues,
  ListUsersQuery,
} from "@erp/api/contracts";
