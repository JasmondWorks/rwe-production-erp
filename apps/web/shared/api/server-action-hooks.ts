"use client";

import {
  useMutation,
  useQuery,
  type UseMutationOptions,
  type UseQueryOptions,
} from "@tanstack/react-query";

import type { ActionResult } from "./types";

/**
 * Unwraps ActionResult so React Query sees normal success/throw semantics:
 * `isError` and `error.message` work, and the message surfaces in a toast.
 */

export type ActionError = Error & { code?: string };

function unwrap<T>(result: ActionResult<T>): T {
  if (!result.success) {
    const error: ActionError = new Error(result.error);
    error.code = result.code;
    throw error;
  }
  return result.data;
}

export function useServerActionQuery<T>(
  queryKey: readonly unknown[],
  action: () => Promise<ActionResult<T>>,
  options?: Omit<UseQueryOptions<T, ActionError>, "queryKey" | "queryFn">,
) {
  return useQuery<T, ActionError>({
    queryKey,
    queryFn: async () => unwrap(await action()),
    ...options,
  });
}

export function useServerActionMutation<TData, TVariables = void>(
  action: (variables: TVariables) => Promise<ActionResult<TData>>,
  options?: Omit<UseMutationOptions<TData, ActionError, TVariables>, "mutationFn">,
) {
  return useMutation<TData, ActionError, TVariables>({
    mutationFn: async (variables) => unwrap(await action(variables)),
    ...options,
  });
}
