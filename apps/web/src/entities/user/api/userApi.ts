import { api } from '@/shared/api/client';
import { AUTH_ENDPOINTS, USER_ENDPOINTS } from '@/shared/constants';

import {
  createUserResponse,
  listUsersQuery,
  resetPasswordResponse,
  userResponse,
  type ChangePasswordBody,
  type CreateUserBody,
  type CreateUserResponse,
  type ListUsersQuery,
  type LoginBody,
  type ResetPasswordResponse,
  type UpdateUserBody,
  type UserResponse,
} from '../model/schema';
import { sessionUserPayload } from '../model/types';
import { z } from 'zod';

const voidSchema = z.void();

export const userApi = {
  login: (body: LoginBody): Promise<UserResponse> =>
    api
      .post(AUTH_ENDPOINTS.LOGIN, body, sessionUserPayload)
      .then((payload) => payload.user),

  logout: (): Promise<void> => api.post(AUTH_ENDPOINTS.LOGOUT, undefined, voidSchema),

  me: (): Promise<UserResponse> =>
    api.get(AUTH_ENDPOINTS.ME, sessionUserPayload).then((payload) => payload.user),

  changePassword: (body: ChangePasswordBody): Promise<void> =>
    api.post(AUTH_ENDPOINTS.CHANGE_PASSWORD, body, voidSchema),

  list: (query: Partial<ListUsersQuery> = {}) =>
    api.getPaged(USER_ENDPOINTS.LIST, userResponse, {
      params: listUsersQuery.partial().parse(query),
    }),

  getById: (id: string): Promise<UserResponse> =>
    api
      .get(USER_ENDPOINTS.byId(id), sessionUserPayload)
      .then((payload) => payload.user),

  create: (body: CreateUserBody): Promise<CreateUserResponse> =>
    api.post(USER_ENDPOINTS.LIST, body, createUserResponse),

  update: (id: string, body: UpdateUserBody): Promise<UserResponse> =>
    api
      .patch(USER_ENDPOINTS.byId(id), body, sessionUserPayload)
      .then((payload) => payload.user),

  resetPassword: (id: string): Promise<ResetPasswordResponse> =>
    api.post(USER_ENDPOINTS.resetPassword(id), undefined, resetPasswordResponse),
};
