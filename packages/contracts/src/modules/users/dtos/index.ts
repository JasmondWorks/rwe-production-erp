import { z } from 'zod';

import { userResponse } from '../../auth/dtos/index.js';
import {
  boolQuery,
  email,
  nonEmptyObject,
  pageQuery,
  roleEnum,
  text,
} from '../../../shared/schemas.js';

export const createUserBody = z
  .object({ name: text(120), email, role: roleEnum })
  .strict();

export const updateUserBody = z
  .object({
    name: text(120).optional(),
    role: roleEnum.optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listUsersQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  role: roleEnum.optional(),
  isActive: boolQuery.optional(),
});

export const createUserResponse = z.object({
  user: userResponse,
  temporaryPassword: z.string(),
});

export const resetPasswordResponse = z.object({ temporaryPassword: z.string() });

export type CreateUserBody = z.infer<typeof createUserBody>;
export type UpdateUserBody = z.infer<typeof updateUserBody>;
export type ListUsersQuery = z.infer<typeof listUsersQuery>;
export type CreateUserResponse = z.infer<typeof createUserResponse>;
export type ResetPasswordResponse = z.infer<typeof resetPasswordResponse>;
