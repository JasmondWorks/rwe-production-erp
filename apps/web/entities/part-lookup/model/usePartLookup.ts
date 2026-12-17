"use client";

import { useState } from "react";

import { useServerActionQuery } from "@/shared/api/server-action-hooks";

import * as actions from "../api/part-lookup.actions";

export const partLookupKeys = {
  root: ["part-lookup"] as const,
  status: ["part-lookup", "status"] as const,
  search: (q: string) => ["part-lookup", "search", q] as const,
};

/**
 * Looking a part up in the distributor catalogue instead of typing its ratings.
 *
 * Searching happens on SUBMIT, never as you type. The quota is 1,000 calls a
 * day and 30 a minute across the whole site, and a type-ahead would spend an
 * afternoon's worth on one field. `submitted` is what the query keys on, so a
 * keystroke changes nothing until someone asks for it.
 *
 * Every result is a SUGGESTION. Lookup sits on top of composing a component by
 * hand and never replaces it — receiving a delivery cannot depend on a third
 * party being reachable, so when this is unavailable the form still works.
 */
export function usePartLookup() {
  const [submitted, setSubmitted] = useState("");

  const status = useServerActionQuery(partLookupKeys.status, actions.partLookupStatusAction, {
    // Whether a key is configured changes on deploy, not during a session.
    staleTime: Infinity,
    retry: false,
  });

  const results = useServerActionQuery(
    partLookupKeys.search(submitted),
    () => actions.searchPartsAction(submitted),
    {
      enabled: submitted.length >= 2 && status.data === true,
      // A miss is a miss; retrying spends the quota to no purpose.
      retry: false,
      // Someone looking up the same part twice in one session is common when
      // logging several bags of it.
      staleTime: 10 * 60 * 1000,
    },
  );

  return {
    /** False when no API key is set — the UI hides the field entirely. */
    isAvailable: status.data === true,
    search: (query: string) => setSubmitted(query.trim()),
    clear: () => setSubmitted(""),
    query: submitted,
    parts: results.data ?? [],
    isSearching: results.isFetching,
    error: results.error?.message ?? null,
    /** A search ran and matched nothing, as opposed to not having run. */
    isEmpty: Boolean(submitted) && !results.isFetching && (results.data?.length ?? 0) === 0,
  };
}
