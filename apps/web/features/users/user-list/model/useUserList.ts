"use client";

import { useQueryState } from "nuqs";
import { useMemo } from "react";

import { userHooks } from "@/entities/user";

/**
 * Page and search live in the URL, not in a store: a user expects both to
 * survive a refresh and to arrive in a shared link.
 */
export function useUserList() {
  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });
  const [search, setSearch] = useQueryState("q", { defaultValue: "" });

  // nuqs values are strings — parse defensively.
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);

  const query = useMemo(
    () => ({
      page,
      limit: 20,
      // An empty string would make the backend filter on "".
      q: search.trim() === "" ? undefined : search.trim(),
    }),
    [page, search],
  );

  const { items, meta, isLoading, isFetching, isError, error, refetch } =
    userHooks.useGetAll(query);

  return {
    users: items,
    meta,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
    search,
    setSearch: (next: string) => {
      void setSearch(next === "" ? null : next);
      void setPageParam(null);
    },
    page,
    setPage: (next: number) => void setPageParam(next === 1 ? null : String(next)),
  };
}
