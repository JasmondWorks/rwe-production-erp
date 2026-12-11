"use client";

import { useQueryClient } from "@tanstack/react-query";

import {
  useServerActionMutation,
  useServerActionQuery,
} from "@/shared/api/server-action-hooks";
import { createResourceKeys } from "@/shared/api/createResourceHooks";
import type { QueryOptions } from "@/shared/api/types";

import * as actions from "../api/component-batch.actions";
import type { AdjustBatchValues } from "./component-batch.schema";

export const componentBatchKeys = createResourceKeys("component-batches");

export function useComponentBatches(query?: QueryOptions, enabled = true) {
  const result = useServerActionQuery(
    componentBatchKeys.list(query),
    () => actions.getComponentBatchesAction(query),
    { enabled },
  );

  return {
    batches: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

/**
 * The batches a production run may draw from for one component — only those with
 * stock left, oldest arrival first so the natural choice is the obvious one.
 */
export function useSelectableBatches(componentId: string | undefined) {
  return useComponentBatches(
    { componentId, hasStock: "true", sort: "arrivalDate", dir: "asc", limit: 100 },
    Boolean(componentId),
  );
}

export function useReceiveShipment() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.receiveShipmentAction, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: componentBatchKeys.root });
      // On-hand is derived from the batches, so components and the dashboard
      // both read stale numbers until they refetch.
      queryClient.invalidateQueries({ queryKey: ["components"] });
      queryClient.invalidateQueries({ queryKey: ["manufacturers"] });
      queryClient.invalidateQueries({ queryKey: ["suppliers"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });

  return {
    receive: mutation.mutateAsync,
    isReceiving: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

/** Changes where a batch sits in the store. */
export function useMoveComponentBatch() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.updateComponentBatchAction, {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: componentBatchKeys.root }),
  });

  return { move: mutation.mutateAsync, isMoving: mutation.isPending };
}

export function useAdjustComponentBatch() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.adjustComponentBatchAction, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: componentBatchKeys.root });
      // On-hand is derived from batches, so the component list is now stale too.
      queryClient.invalidateQueries({ queryKey: ["components"] });
    },
  });

  return {
    adjust: mutation.mutateAsync,
    isAdjusting: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export type AdjustInput = AdjustBatchValues & { id: string };
