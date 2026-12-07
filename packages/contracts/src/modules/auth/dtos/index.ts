import { z } from 'zod';

import { dt, email, id, roleEnum } from '../../../shared/schemas.js';

export const loginBody = z
  .object({ email, password: z.string().min(1).max(200) })
  .strict();

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1).max(200),
    newPassword: z.string().min(10).max(200),
  })
  .strict()
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ['newPassword'],
    message: 'New password must differ from the current one',
  });

export const userResponse = z.object({
  id,
  name: z.string(),
  email: z.string(),
  role: roleEnum,
  isActive: z.boolean(),
  mustChangePassword: z.boolean(),
  lastLoginAt: dt.nullable(),
  createdAt: dt,
});

export const loginResponse = z.object({ user: userResponse });

export type LoginBody = z.infer<typeof loginBody>;
export type ChangePasswordBody = z.infer<typeof changePasswordBody>;
export type UserResponse = z.infer<typeof userResponse>;
export type LoginResponse = z.infer<typeof loginResponse>;
