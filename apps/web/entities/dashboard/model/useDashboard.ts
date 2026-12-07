"use client";

import { useServerActionQuery } from "@/shared/api/server-action-hooks";

import { getDashboardAction } from "../api/dashboard.actions";

export function useDashboard() {
  const result = useServerActionQuery(["dashboard", "summary"], getDashboardAction);
  return {
    summary: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
    refetch: result.refetch,
  };
}
