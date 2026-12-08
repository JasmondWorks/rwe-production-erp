"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type {
  AdjustBatchValues,
  ComponentBatch,
  CreateComponentBatchValues,
} from "../model/component-batch.schema";

export async function getComponentBatchesAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<ComponentBatch[]>>("/component-batches", {
      method: "GET",
      params: query as Record<string, string | number | boolean | undefined>,
    });
    const paged: Paged<ComponentBatch> = {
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
  }, "Could not load component batches");
}

/** Logs one physical bag into inventory. Returns it so the label can print. */
export async function createComponentBatchAction(values: CreateComponentBatchValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ batch: ComponentBatch }>>(
      "/component-batches",
      { method: "POST", body: values },
    );
    return response.data.batch;
  }, "Could not add that bag to inventory");
}

export async function getComponentBatchByIdAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ batch: ComponentBatch }>>(
      `/component-batches/${id}`,
      { method: "GET" },
    );
    return response.data.batch;
  }, "Could not load that batch");
}

/** Looks a bag up by the code printed on its label. */
export async function getComponentBatchByCodeAction(code: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ batch: ComponentBatch }>>(
      `/component-batches/by-code/${encodeURIComponent(code)}`,
      { method: "GET" },
    );
    return response.data.batch;
  }, "No batch with that code");
}

export async function adjustComponentBatchAction({
  id,
  ...body
}: AdjustBatchValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ batch: ComponentBatch }>>(
      `/component-batches/${id}/adjustments`,
      { method: "POST", body },
    );
    return response.data.batch;
  }, "Could not adjust the batch");
}
