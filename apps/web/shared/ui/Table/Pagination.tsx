"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "../button";
import type { PageMeta } from "./types";

export interface PaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

/** Server-side pagination: no list loads more than one page of rows. */
export function Pagination({ meta, onPageChange, isLoading }: PaginationProps) {
  const first = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const last = Math.min(meta.page * meta.limit, meta.total);

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-caption text-text-3">
        {meta.total === 0 ? (
          "No results"
        ) : (
          <>
            Showing <span className="numeric text-text-1">{first}</span>–
            <span className="numeric text-text-1">{last}</span> of{" "}
            <span className="numeric text-text-1">{meta.total.toLocaleString()}</span>
          </>
        )}
      </p>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page <= 1 || isLoading}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft />
          Previous
        </Button>
        <span className="numeric text-caption text-text-3">
          {meta.page} / {meta.totalPages}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.totalPages || isLoading}
          onClick={() => onPageChange(meta.page + 1)}
        >
          Next
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
