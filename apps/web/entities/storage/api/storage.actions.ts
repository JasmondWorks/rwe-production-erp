"use server";

import type { RackResponse, StorageArea } from "@erp/contracts";

import type { ApiResponse } from "@/shared/api/types";
import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";

export async function getStorageAction(area: StorageArea) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<RackResponse[]>>("/storage", {
      method: "GET",
      params: { area },
    });
    return response.data;
  }, "Could not load the racks");
}
