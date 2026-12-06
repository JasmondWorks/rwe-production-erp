'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '@/shared/api/api-error';

import type {
  ChangePasswordBody,
  CreateUserBody,
  ListUsersQuery,
  LoginBody,
  UpdateUserBody,
  UserResponse,
} from '../model/schema';
import { userApi } from './userApi';

export const userKeys = {
  all: ['users'] as const,
  lists: () => [...userKeys.all, 'list'] as const,
  list: (query: Partial<ListUsersQuery>) => [...userKeys.lists(), query] as const,
  detail: (id: string) => [...userKeys.all, 'detail', id] as const,
};

export const authKeys = {
  me: ['auth', 'me'] as const,
};

/**
 * The single source of truth for the current user. React Query owns it, so
 * every consumer shares one cache entry and one in-flight request — no
 * duplicate store to drift out of sync.
 */
export function useAuth() {
  const query = useQuery<UserResponse | null>({
    queryKey: authKeys.me,
    queryFn: async () => {
      try {
        return await userApi.me();
      } catch (error) {
        // A 401 is an answer, not a transient failure.
        if (ApiError.isApiError(error) && error.status === 401) return null;
        throw error;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  return {
    user: query.data ?? null,
    isAuthenticated: Boolean(query.data),
    mustChangePassword: query.data?.mustChangePassword ?? false,
    isLoading: query.isLoading,
    isError: query.isError,
  };
}

export function useLogin() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (body: LoginBody) => userApi.login(body),
    // Seed the cache so the shell renders without a second round trip.
    onSuccess: (user) => queryClient.setQueryData(authKeys.me, user),
  });

  return { login: mutation.mutateAsync, isLoggingIn: mutation.isPending };
}

export function useLogout() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => userApi.logout(),
    onSettled: () => queryClient.clear(),
  });

  return { logout: mutation.mutateAsync, isLoggingOut: mutation.isPending };
}

export function useChangePassword() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (body: ChangePasswordBody) => userApi.changePassword(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: authKeys.me }),
  });

  return { changePassword: mutation.mutateAsync, isChanging: mutation.isPending };
}

export function useUsers(query: Partial<ListUsersQuery> = {}) {
  const result = useQuery({
    queryKey: userKeys.list(query),
    queryFn: () => userApi.list(query),
  });

  return {
    users: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isError: result.isError,
    refetch: result.refetch,
  };
}

export function useUser(id: string) {
  const query = useQuery({
    queryKey: userKeys.detail(id),
    queryFn: () => userApi.getById(id),
    enabled: Boolean(id),
  });

  return { user: query.data, isLoading: query.isLoading, isError: query.isError };
}

export function useCreateUser() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: (body: CreateUserBody) => userApi.create(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.lists() }),
  });

  return { createUser: mutation.mutateAsync, isCreating: mutation.isPending };
}

export function useUpdateUser() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateUserBody }) =>
      userApi.update(id, body),
    onSuccess: (user) => {
      queryClient.invalidateQueries({ queryKey: userKeys.lists() });
      queryClient.setQueryData(userKeys.detail(user.id), user);
    },
  });

  return { updateUser: mutation.mutateAsync, isUpdating: mutation.isPending };
}

export function useResetUserPassword() {
  const mutation = useMutation({
    mutationFn: (id: string) => userApi.resetPassword(id),
  });

  return { resetPassword: mutation.mutateAsync, isResetting: mutation.isPending };
}
