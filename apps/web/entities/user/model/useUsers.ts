"use client";

import { useQueryClient } from "@tanstack/react-query";

import { createResourceHooks } from "@/shared/api/createResourceHooks";
import { useServerActionMutation } from "@/shared/api/server-action-hooks";

import * as actions from "../api/user.actions";
import type { User } from "./types";
import type { CreateUserValues, UpdateUserValues } from "./user.schema";

/** Standard CRUD from the factory — no hand-written near-identical hooks. */
export const userHooks = createResourceHooks<User, CreateUserValues, UpdateUserValues>(
  "users",
  {
    getAll: actions.getUsersAction,
    getById: actions.getUserByIdAction,
    update: actions.updateUserAction,
  },
);

export const userKeys = userHooks.keys;

/**
 * Create is hand-written rather than taken from the factory: the response
 * carries a temporary password shown ONCE, so the caller needs it back and it
 * must never enter the query cache.
 */
export function useCreateUser() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.createUserAction, {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: userKeys.all }),
  });

  return {
    createUser: mutation.mutateAsync,
    isCreating: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useResetUserPassword() {
  const mutation = useServerActionMutation(actions.resetUserPasswordAction);
  return {
    resetPassword: mutation.mutateAsync,
    isResetting: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useUpdateUser() {
  return userHooks.useUpdate();
}
