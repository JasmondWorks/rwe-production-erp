"use client";

import { useServerActionQuery } from "@/shared/api/server-action-hooks";

import * as actions from "../api/trace.actions";

export const traceKeys = {
  root: ["trace"] as const,
  subBatch: (code: string) => ["trace", "sub-batch", code] as const,
  componentBatch: (code: string) => ["trace", "component-batch", code] as const,
  manufacturer: (id: string) => ["trace", "manufacturer", id] as const,
};

/**
 * A code is either a unit ID (PB-…-A) or a bag label (CB-…). The screen decides
 * which trace to run from the prefix rather than making the user choose,
 * because someone holding a label does not think in terms of endpoints.
 */
export type TraceKind = "SUB_BATCH" | "COMPONENT_BATCH" | "UNKNOWN";

export function classifyCode(raw: string): TraceKind {
  const code = raw.trim().toUpperCase();
  if (/^PB-\d{4}-\d{4}-[A-Z]+$/.test(code)) return "SUB_BATCH";
  if (/^CB-\d{4}-\d{4}$/.test(code)) return "COMPONENT_BATCH";
  return "UNKNOWN";
}

export function useSubBatchTrace(code: string | null) {
  const result = useServerActionQuery(
    traceKeys.subBatch(code ?? ""),
    () => actions.traceSubBatchAction(code!),
    { enabled: Boolean(code) },
  );
  return {
    trace: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
  };
}

export function useComponentBatchTrace(code: string | null) {
  const result = useServerActionQuery(
    traceKeys.componentBatch(code ?? ""),
    () => actions.traceComponentBatchAction(code!),
    { enabled: Boolean(code) },
  );
  return {
    trace: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
  };
}

export function useManufacturerTrace(id: string | null) {
  const result = useServerActionQuery(
    traceKeys.manufacturer(id ?? ""),
    () => actions.traceManufacturerAction(id!),
    { enabled: Boolean(id) },
  );
  return {
    trace: result.data,
    isLoading: result.isLoading,
    isError: result.isError,
    error: result.error?.message ?? null,
  };
}
