"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type { User } from "../model/types";
import type {
  ChangePasswordValues,
  CreateUserValues,
  LoginValues,
  UpdateUserValues,
} from "../model/user.schema";

interface CreatedUser {
  user: User;
  temporaryPassword: string;
}

export async function loginAction(values: LoginValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ user: User }>>("/auth/login", {
      method: "POST",
      body: values,
      // The login request itself must not carry a stale session cookie.
      skipAuth: true,
    });
    return response.data.user;
  }, "Could not sign you in");
}

export async function logoutAction() {
  return withSafeAction(async () => {
    await apiClient<void>("/auth/logout", { method: "POST", noRedirect: true });
  }, "Could not sign you out");
}

export async function changePasswordAction(values: ChangePasswordValues) {
  return withSafeAction(async () => {
    await apiClient<void>("/auth/change-password", { method: "POST", body: values });
  }, "Could not change your password");
}

export async function getUsersAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<User[]>>("/users", {
      method: "GET",
      params: {
        page: query?.page,
        limit: query?.limit,
        q: query?.q,
        role: query?.role as string | undefined,
        isActive: query?.isActive as string | undefined,
      },
    });

    const paged: Paged<User> = {
      items: response.data,
      meta:
        response.meta ?? {
          page: 1,
          limit: response.data.length,
          total: response.data.length,
          totalPages: 1,
        },
    };
    return paged;
  }, "Could not load users");
}

export async function getUserByIdAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ user: User }>>(`/users/${id}`, {
      method: "GET",
    });
    return response.data.user;
  }, "Could not load that user");
}

export async function createUserAction(values: CreateUserValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<CreatedUser>>("/users", {
      method: "POST",
      body: values,
    });
    return response.data;
  }, "Could not create the user");
}

export async function updateUserAction({ id, ...values }: UpdateUserValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ user: User }>>(`/users/${id}`, {
      method: "PATCH",
      body: values,
    });
    return response.data.user;
  }, "Could not update the user");
}

export async function resetUserPasswordAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ temporaryPassword: string }>>(
      `/users/${id}/reset-password`,
      { method: "POST" },
    );
    return response.data.temporaryPassword;
  }, "Could not reset the password");
}
