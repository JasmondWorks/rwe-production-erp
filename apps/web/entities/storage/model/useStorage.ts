"use client";

import type { StorageArea } from "@erp/contracts";

import { useServerActionQuery } from "@/shared/api/server-action-hooks";

import { getStorageAction } from "../api/storage.actions";

/** The racks in one area, each with its locations and bins. */
export function useStorage(area: StorageArea) {
  const result = useServerActionQuery(["storage", area], () => getStorageAction(area), {
    // Saving a component or batch can create places, so a form re-reads them
    // every time it opens.
    refetchOnMount: "always",
  });

  return { racks: result.data ?? [] };
}
