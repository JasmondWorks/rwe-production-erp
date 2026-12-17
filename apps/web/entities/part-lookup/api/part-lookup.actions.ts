"use server";

import { withSafeAction } from "@/shared/lib/safe-action";
import { apiClient } from "@/shared/lib/api-client";
import type { ApiResponse } from "@/shared/api/types";
import type { PartLookupResult } from "../model/part-lookup.schema";

/**
 * Declared `async` rather than as an arrow returning a promise: Next requires
 * every export of a "use server" module to be an async function, and it is a
 * build-time error rather than a type error, so tsc will not catch it.
 */
export async function searchPartsAction(q: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ parts: PartLookupResult[] }>>(
      "/parts/search",
      { method: "GET", params: { q } },
    );
    return response.data.parts;
  }, "Could not search the parts catalogue");
}

export async function partLookupStatusAction() {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ configured: boolean }>>("/parts/status", {
      method: "GET",
    });
    return response.data.configured;
  }, "Could not check whether part lookup is available");
}
