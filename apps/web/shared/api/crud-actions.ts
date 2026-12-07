import "server-only";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

/**
 * Builds the four Server Action bodies a master-data resource needs.
 *
 * Not a Server Action module itself — `server-only`, called FROM one. Each
 * entity still owns its own `"use server"` file so only its narrowly typed
 * functions are exposed; this just removes the identical body from four of
 * them.
 *
 * `singular` is the key the API nests a single record under: the envelope is
 * `{ data: { supplier: {...} } }`, matching the API Contracts.
 */
export function crudCalls<T, TCreate, TUpdate>(
  path: string,
  singular: string,
  label: string,
) {
  return {
    getAll: (query?: QueryOptions) =>
      withSafeAction(async () => {
        const response = await apiClient<ApiResponse<T[]>>(path, {
          method: "GET",
          params: query as Record<string, string | number | boolean | undefined>,
        });
        const paged: Paged<T> = {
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
      }, `Could not load ${label}`),

    getById: (id: string) =>
      withSafeAction(async () => {
        const response = await apiClient<ApiResponse<Record<string, T>>>(`${path}/${id}`, {
          method: "GET",
        });
        return response.data[singular] as T;
      }, `Could not load that ${label}`),

    create: (body: TCreate) =>
      withSafeAction(async () => {
        const response = await apiClient<ApiResponse<Record<string, T>>>(path, {
          method: "POST",
          body,
        });
        return response.data[singular] as T;
      }, `Could not create the ${label}`),

    update: ({ id, ...body }: TUpdate & { id: string }) =>
      withSafeAction(async () => {
        const response = await apiClient<ApiResponse<Record<string, T>>>(`${path}/${id}`, {
          method: "PATCH",
          body,
        });
        return response.data[singular] as T;
      }, `Could not update the ${label}`),
  };
}
