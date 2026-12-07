"use client";

import { useMemo } from "react";
import { useQueryState } from "nuqs";

/**
 * Page and search live in the URL, so both survive a refresh and travel in a
 * shared link.
 *
 * The VIEW owns this and feeds the result to its list hook — the table must not
 * own it, or the control would change the URL while the query ignored it.
 */
export function useMasterDataQuery(limit = 20) {
  const [search, setSearchParam] = useQueryState("q", { defaultValue: "" });
  const [pageParam, setPageParam] = useQueryState("page", { defaultValue: "1" });

  // nuqs values are strings — parse defensively.
  const page = Math.max(1, Number.parseInt(pageParam, 10) || 1);
  const trimmed = search.trim();

  const query = useMemo(
    // An empty string would make the backend filter on "".
    () => ({ page, limit, q: trimmed === "" ? undefined : trimmed }),
    [page, limit, trimmed],
  );

  return {
    query,
    search,
    setSearch: (next: string) => {
      void setSearchParam(next === "" ? null : next);
      // A new search invalidates the current page.
      void setPageParam(null);
    },
    page,
    setPage: (next: number) => void setPageParam(next === 1 ? null : String(next)),
  };
}
