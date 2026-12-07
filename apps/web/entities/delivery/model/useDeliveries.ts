"use client";

import { useQueryClient } from "@tanstack/react-query";

import { createResourceKeys } from "@/shared/api/createResourceHooks";
import {
  useServerActionMutation,
  useServerActionQuery,
} from "@/shared/api/server-action-hooks";
import type { QueryOptions } from "@/shared/api/types";

import * as actions from "../api/delivery.actions";

export const deliveryKeys = createResourceKeys("deliveries");

export function useDeliveries(query?: QueryOptions) {
  const result = useServerActionQuery(
    deliveryKeys.list(query),
    () => actions.getDeliveriesAction(query),
  );

  return {
    deliveries: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

export function useDelivery(id: string | undefined) {
  const result = useServerActionQuery(
    deliveryKeys.detail(id ?? ""),
    () => actions.getDeliveryByIdAction(id!),
    { enabled: Boolean(id) },
  );

  return {
    delivery: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
  };
}

export function useCreateDelivery() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.createDeliveryAction, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: deliveryKeys.root });
      // New bags change on-hand and the batch lists.
      queryClient.invalidateQueries({ queryKey: ["component-batches"] });
      queryClient.invalidateQueries({ queryKey: ["components"] });
    },
  });

  return {
    createDelivery: mutation.mutateAsync,
    isCreating: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
