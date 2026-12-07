"use client";

import { useQueryClient } from "@tanstack/react-query";

import { createResourceKeys } from "@/shared/api/createResourceHooks";
import {
  useServerActionMutation,
  useServerActionQuery,
} from "@/shared/api/server-action-hooks";
import type { QueryOptions } from "@/shared/api/types";

import * as actions from "../api/shipment.actions";

export const shipmentKeys = createResourceKeys("shipments");
export const finishedStockKeys = createResourceKeys("finished-stock");

export function useShipments(query?: QueryOptions) {
  const result = useServerActionQuery(shipmentKeys.list(query), () =>
    actions.getShipmentsAction(query),
  );
  return {
    shipments: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

export function useFinishedStock(query?: QueryOptions) {
  const result = useServerActionQuery(finishedStockKeys.list(query), () =>
    actions.getFinishedStockAction(query),
  );
  return {
    rows: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

export function useCreateShipment() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.createShipmentAction, {
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: shipmentKeys.root });
      // Shipping draws finished stock down.
      queryClient.invalidateQueries({ queryKey: finishedStockKeys.root });
    },
  });
  return {
    createShipment: mutation.mutateAsync,
    isCreating: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
