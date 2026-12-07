"use client";

import { useQueryClient } from "@tanstack/react-query";

import type { ActionResult, Paged, QueryOptions } from "./types";
import { useServerActionMutation, useServerActionQuery } from "./server-action-hooks";

/**
 * The CRUD factory. Any entity with standard CRUD gets the whole hook set from
 * one call — do not hand-write five near-identical hooks.
 */

export interface ResourceActions<T, TCreate, TUpdate> {
  getAll?: (query?: QueryOptions) => Promise<ActionResult<Paged<T>>>;
  getById?: (id: string) => Promise<ActionResult<T>>;
  create?: (data: TCreate) => Promise<ActionResult<T>>;
  update?: (data: TUpdate & { id: string }) => Promise<ActionResult<T>>;
  remove?: (id: string) => Promise<ActionResult<void>>;
}

export function createResourceKeys(resource: string) {
  return {
    root: [resource] as const,
    all: [resource, "list"] as const,
    list: (query?: QueryOptions) => [resource, "list", query ?? {}] as const,
    details: [resource, "detail"] as const,
    detail: (id: string) => [resource, "detail", id] as const,
  };
}

export function createResourceHooks<T, TCreate = Partial<T>, TUpdate = Partial<T>>(
  resource: string,
  actions: ResourceActions<T, TCreate, TUpdate>,
) {
  const keys = createResourceKeys(resource);

  function useGetAll(query?: QueryOptions, options?: { enabled?: boolean }) {
    const result = useServerActionQuery<Paged<T>>(
      keys.list(query),
      () => actions.getAll!(query),
      { enabled: options?.enabled ?? Boolean(actions.getAll) },
    );

    return {
      items: result.data?.items ?? [],
      meta: result.data?.meta,
      isLoading: result.isLoading,
      isFetching: result.isFetching,
      isError: result.isError,
      error: result.error?.message ?? null,
      refetch: result.refetch,
    };
  }

  function useGetById(id: string | undefined) {
    const result = useServerActionQuery<T>(
      keys.detail(id ?? ""),
      () => actions.getById!(id!),
      { enabled: Boolean(id) && Boolean(actions.getById) },
    );

    return {
      item: result.data,
      isLoading: result.isLoading,
      isError: result.isError,
      error: result.error?.message ?? null,
    };
  }

  function useCreate() {
    const queryClient = useQueryClient();
    const mutation = useServerActionMutation<T, TCreate>(
      (data) => actions.create!(data),
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }) },
    );
    return {
      create: mutation.mutateAsync,
      isCreating: mutation.isPending,
      error: mutation.error?.message ?? null,
    };
  }

  function useUpdate() {
    const queryClient = useQueryClient();
    const mutation = useServerActionMutation<T, TUpdate & { id: string }>(
      (payload) => actions.update!(payload),
      {
        onSuccess: (_data, variables) => {
          queryClient.invalidateQueries({ queryKey: keys.all });
          queryClient.invalidateQueries({ queryKey: keys.detail(variables.id) });
        },
      },
    );
    return {
      update: mutation.mutateAsync,
      isUpdating: mutation.isPending,
      error: mutation.error?.message ?? null,
    };
  }

  function useRemove() {
    const queryClient = useQueryClient();
    const mutation = useServerActionMutation<void, string>(
      (id) => actions.remove!(id),
      { onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }) },
    );
    return {
      remove: mutation.mutateAsync,
      isRemoving: mutation.isPending,
      error: mutation.error?.message ?? null,
    };
  }

  return { keys, useGetAll, useGetById, useCreate, useUpdate, useRemove };
}
