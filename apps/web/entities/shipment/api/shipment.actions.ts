"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type {
  CreateShipmentValues,
  FinishedStockRow,
  Shipment,
  ShipmentDetail,
} from "../model/shipment.schema";

export async function getShipmentsAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<Shipment[]>>("/shipments", {
      method: "GET",
      params: query as Record<string, string | number | boolean | undefined>,
    });
    const paged: Paged<Shipment> = {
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
  }, "Could not load shipments");
}

export async function getShipmentByIdAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ shipment: ShipmentDetail }>>(
      `/shipments/${id}`,
      { method: "GET" },
    );
    return response.data.shipment;
  }, "Could not load that shipment");
}

/** Finished units available to ship, by sub-batch. */
export async function getFinishedStockAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<FinishedStockRow[]>>(
      "/shipments/finished-stock",
      {
        method: "GET",
        params: query as Record<string, string | number | boolean | undefined>,
      },
    );
    const paged: Paged<FinishedStockRow> = {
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
  }, "Could not load finished stock");
}

export async function createShipmentAction(body: CreateShipmentValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ shipment: ShipmentDetail }>>(
      "/shipments",
      { method: "POST", body },
    );
    return response.data.shipment;
  }, "Could not record the shipment");
}
