"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type {
  CloseSubBatchValues,
  ProductionRun,
  ProductionRunDetail,
  StartProductionValues,
  ProductionSimulation,
  RollOverValues,
  SimulateProductionValues,
  SwapSourcesValues,
} from "../model/production.schema";

export async function getProductionRunsAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<ProductionRun[]>>("/production", {
      method: "GET",
      params: query as Record<string, string | number | boolean | undefined>,
    });
    const paged: Paged<ProductionRun> = {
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
  }, "Could not load production runs");
}

export async function getProductionRunAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}`,
      { method: "GET" },
    );
    return response.data.run;
  }, "Could not load that run");
}

export async function startProductionAction(body: StartProductionValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      "/production",
      { method: "POST", body },
    );
    return response.data.run;
  }, "Could not start the run");
}

/** Mints the ID printed on every unit in the sub-batch. */
export async function closeSubBatchAction({
  id,
  ...body
}: CloseSubBatchValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}/sub-batches`,
      { method: "POST", body },
    );
    return response.data.run;
  }, "Could not close the sub-batch");
}

/**
 * A what-if across several products: can the shelf cover the lot? Writes
 * nothing — it is a POST only because a plan does not fit in a query string.
 */
export async function simulateProductionAction(body: SimulateProductionValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ simulation: ProductionSimulation }>>(
      "/production/simulate",
      { method: "POST", body },
    );
    return response.data.simulation;
  }, "Could not run the simulation");
}

/**
 * Bridges a bag change: the spent bag's tail plus a top-up from the
 * replacement become one bag holding exactly one unit's worth.
 */
export async function rollOverAction({
  id,
  ...body
}: RollOverValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}/roll-over`,
      { method: "POST", body },
    );
    return response.data.run;
  }, "Could not roll the batch over");
}

/** Swaps a fresh bag in for one that ran dry. */
export async function swapSourcesAction({
  id,
  ...body
}: SwapSourcesValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}/sources`,
      { method: "POST", body },
    );
    return response.data.run;
  }, "Could not swap the batch");
}

export async function endProductionRunAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}/end`,
      { method: "POST" },
    );
    return response.data.run;
  }, "Could not end the run");
}

export async function cancelProductionRunAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ run: ProductionRunDetail }>>(
      `/production/${id}/cancel`,
      { method: "POST" },
    );
    return response.data.run;
  }, "Could not cancel the run");
}
