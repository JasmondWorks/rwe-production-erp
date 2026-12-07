"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse } from "@/shared/api/types";

import type {
  ComponentBatchTrace,
  PartyTrace,
  SubBatchTrace,
} from "../model/trace.schema";

/** From a printed unit ID: what is in it, and who else holds units from it. */
export async function traceSubBatchAction(code: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<SubBatchTrace>>(
      `/trace/sub-batches/${encodeURIComponent(code)}`,
      { method: "GET" },
    );
    return response.data;
  }, "No sub-batch with that code");
}

/** The recall query: from a bag forward to every affected unit and distributor. */
export async function traceComponentBatchAction(code: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<ComponentBatchTrace>>(
      `/trace/component-batches/${encodeURIComponent(code)}`,
      { method: "GET" },
    );
    return response.data;
  }, "No component batch with that code");
}

export async function traceManufacturerAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<PartyTrace>>(
      `/trace/manufacturers/${id}`,
      { method: "GET" },
    );
    return response.data;
  }, "Could not trace that manufacturer");
}

export async function traceSupplierAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<PartyTrace>>(
      `/trace/suppliers/${id}`,
      { method: "GET" },
    );
    return response.data;
  }, "Could not trace that supplier");
}
