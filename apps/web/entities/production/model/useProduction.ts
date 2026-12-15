"use client";

import { useQueryClient } from "@tanstack/react-query";

import { createResourceKeys } from "@/shared/api/createResourceHooks";
import {
  useServerActionMutation,
  useServerActionQuery,
} from "@/shared/api/server-action-hooks";
import type { QueryOptions } from "@/shared/api/types";

import * as actions from "../api/production.actions";

export const productionKeys = createResourceKeys("production");

/** Anything that consumes components invalidates bags and on-hand too. */
function useProductionInvalidation() {
  const queryClient = useQueryClient();
  return (runId?: string) => {
    queryClient.invalidateQueries({ queryKey: productionKeys.root });
    if (runId) {
      queryClient.invalidateQueries({ queryKey: productionKeys.detail(runId) });
    }
    queryClient.invalidateQueries({ queryKey: ["component-batches"] });
    queryClient.invalidateQueries({ queryKey: ["components"] });
    queryClient.invalidateQueries({ queryKey: ["finished-stock"] });
  };
}

export function useProductionRuns(query?: QueryOptions) {
  const result = useServerActionQuery(productionKeys.list(query), () =>
    actions.getProductionRunsAction(query),
  );

  return {
    runs: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

export function useProductionRun(id: string | undefined) {
  const result = useServerActionQuery(
    productionKeys.detail(id ?? ""),
    () => actions.getProductionRunAction(id!),
    { enabled: Boolean(id) },
  );

  return {
    run: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

export function useStartProduction() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.startProductionAction, {
    onSuccess: () => invalidate(),
  });
  return {
    startProduction: mutation.mutateAsync,
    isStarting: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useCloseSubBatch() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.closeSubBatchAction, {
    onSuccess: (_data, variables) => invalidate(variables.id),
  });
  return {
    closeSubBatch: mutation.mutateAsync,
    isClosing: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

/**
 * The plan check. A mutation hook because it POSTs, but it changes nothing —
 * so there is no cache to invalidate, and the result is held by the caller.
 */
export function useSimulateProduction() {
  const mutation = useServerActionMutation(actions.simulateProductionAction);
  return {
    runSimulation: mutation.mutateAsync,
    simulation: mutation.data ?? null,
    isSimulating: mutation.isPending,
    error: mutation.error?.message ?? null,
    reset: mutation.reset,
  };
}

export function useRollOver() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.rollOverAction, {
    onSuccess: (_data, variables) => invalidate(variables.id),
  });
  return {
    rollOver: mutation.mutateAsync,
    isRollingOver: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useSwapSources() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.swapSourcesAction, {
    onSuccess: (_data, variables) => invalidate(variables.id),
  });
  return {
    swapSources: mutation.mutateAsync,
    isSwapping: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useEndProductionRun() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.endProductionRunAction, {
    onSuccess: (_data, id) => invalidate(id),
  });
  return { endRun: mutation.mutateAsync, isEnding: mutation.isPending };
}

export function useCancelProductionRun() {
  const invalidate = useProductionInvalidation();
  const mutation = useServerActionMutation(actions.cancelProductionRunAction, {
    onSuccess: (_data, id) => invalidate(id),
  });
  return { cancelRun: mutation.mutateAsync, isCancelling: mutation.isPending };
}
