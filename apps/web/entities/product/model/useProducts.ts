"use client";

import { useQueryClient } from "@tanstack/react-query";

import { createResourceKeys } from "@/shared/api/createResourceHooks";
import {
  useServerActionMutation,
  useServerActionQuery,
} from "@/shared/api/server-action-hooks";
import type { QueryOptions } from "@/shared/api/types";

import * as actions from "../api/product.actions";

export const productKeys = createResourceKeys("products");

export function useProducts(query?: QueryOptions) {
  const result = useServerActionQuery(productKeys.list(query), () =>
    actions.getProductsAction(query),
  );

  return {
    products: result.data?.items ?? [],
    meta: result.data?.meta,
    isLoading: result.isLoading,
    isFetching: result.isFetching,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}

/** Base-eligible products, for the "base product" picker on a new variant. */
export function useProductBaseOptions() {
  const result = useServerActionQuery(productKeys.list({ scope: "base-options" }), () =>
    actions.getProductBaseOptionsAction(),
  );

  return {
    options: result.data ?? [],
    isLoading: result.isLoading,
  };
}

export function useProduct(id: string | undefined) {
  const result = useServerActionQuery(
    productKeys.detail(id ?? ""),
    () => actions.getProductByIdAction(id!),
    { enabled: Boolean(id) },
  );

  return {
    product: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
  };
}

export function useCreateProduct() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.createProductAction, {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: productKeys.root }),
  });
  return {
    createProduct: mutation.mutateAsync,
    isCreating: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function useUpdateProduct() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.updateProductAction, {
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: productKeys.all });
      queryClient.invalidateQueries({ queryKey: productKeys.detail(variables.id) });
    },
  });
  return {
    updateProduct: mutation.mutateAsync,
    isUpdating: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}

export function usePutBom() {
  const queryClient = useQueryClient();
  const mutation = useServerActionMutation(actions.putBomAction, {
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: productKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: productKeys.all });
    },
  });
  return {
    putBom: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error?.message ?? null,
  };
}
