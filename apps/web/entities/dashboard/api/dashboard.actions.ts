"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse } from "@/shared/api/types";
import type { DashboardResponse } from "@erp/api/contracts";

export async function getDashboardAction() {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<DashboardResponse>>(
      "/dashboard/summary",
      { method: "GET" },
    );
    return response.data;
  }, "Could not load the dashboard");
}
