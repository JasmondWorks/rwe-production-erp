"use server";

import { apiClient } from "@/shared/lib/api-client";
import { withSafeAction } from "@/shared/lib/safe-action";
import type { ApiResponse, Paged, QueryOptions } from "@/shared/api/types";

import type {
  CreateProductValues,
  Product,
  ProductBaseOption,
  ProductDetail,
  PutBomValues,
  UpdateProductValues,
} from "../model/product.schema";

export async function getProductsAction(query?: QueryOptions) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<Product[]>>("/products", {
      method: "GET",
      params: query as Record<string, string | number | boolean | undefined>,
    });
    const paged: Paged<Product> = {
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
  }, "Could not load products");
}

export async function getProductByIdAction(id: string) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ product: ProductDetail }>>(
      `/products/${id}`,
      { method: "GET" },
    );
    return response.data.product;
  }, "Could not load that product");
}

/** Base-eligible products — a variant can point at one of these, not at another variant. */
export async function getProductBaseOptionsAction() {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ products: ProductBaseOption[] }>>(
      "/products/base-options",
      { method: "GET" },
    );
    return response.data.products;
  }, "Could not load base products");
}

export async function createProductAction(body: CreateProductValues) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ product: ProductDetail }>>("/products", {
      method: "POST",
      body,
    });
    return response.data.product;
  }, "Could not create the product");
}

export async function updateProductAction({
  id,
  ...body
}: UpdateProductValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ product: ProductDetail }>>(
      `/products/${id}`,
      { method: "PATCH", body },
    );
    return response.data.product;
  }, "Could not update the product");
}

/** PUT replaces the whole BOM; an empty items array clears it. */
export async function putBomAction({ id, ...body }: PutBomValues & { id: string }) {
  return withSafeAction(async () => {
    const response = await apiClient<ApiResponse<{ product: ProductDetail }>>(
      `/products/${id}/bom`,
      { method: "PUT", body },
    );
    return response.data.product;
  }, "Could not save the BOM");
}
