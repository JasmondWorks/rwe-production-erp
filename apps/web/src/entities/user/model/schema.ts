/**
 * The API's DTOs are the single source of truth, so forms and responses
 * validate identically on both sides (System Design Document section 9).
 * Never hand-write an interface for API data.
 */
export {
  userResponse,
  loginBody,
  changePasswordBody,
  createUserBody,
  updateUserBody,
  listUsersQuery,
  createUserResponse,
  resetPasswordResponse,
  roleEnum,
} from '@erp/api/contracts';

export type {
  UserResponse,
  LoginBody,
  ChangePasswordBody,
  CreateUserBody,
  UpdateUserBody,
  ListUsersQuery,
  CreateUserResponse,
  ResetPasswordResponse,
  Role,
} from '@erp/api/contracts';
