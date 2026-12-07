"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type {
  CreateDeliveryValues,
  Delivery,
  DeliveryDetail,
} from "../model/delivery.schema";

export async function getDeliveriesAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<Delivery[]>>("/deliveries", {
      method: "GET",
      params: query as Record<string, string | number | boolean | undefined>,
    });
    const paged: Paged<Delivery> = {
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
  }, "Could not load deliveries");
}

export async function getDeliveryByIdAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ delivery: DeliveryDetail }>>(
      `/deliveries/${id}`,
      { method: "GET" },
    );
    return response.data.delivery;
  }, "Could not load that delivery");
}

/**
 * Records an arrival and every bag in it. The response carries the generated
 * CB- codes, which are what get printed and attached.
 */
export async function createDeliveryAction(body: CreateDeliveryValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ delivery: DeliveryDetail }>>(
      "/deliveries",
      { method: "POST", body },
    );
    return response.data.delivery;
  }, "Could not record the delivery");
}
