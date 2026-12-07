'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import type { PageMeta } from '@/shared/types/pagination';

export interface PaginationProps {
  meta: PageMeta;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
}

/** Server-side pagination: no list ever loads more than one page of rows. */
export function Pagination({ meta, onPageChange, isLoading }: PaginationProps) {
  const first = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const last = Math.min(meta.page * meta.limit, meta.total);

  return (
    <nav
      aria-label="Pagination"
      className="flex flex-wrap items-center justify-between gap-3"
    >
      <p aria-live="polite" className="text-sm text-muted-foreground">
        {meta.total === 0 ? (
          'No results'
        ) : (
          <>
            Showing <span className="numeric font-medium text-foreground">{first}</span>–
            <span className="numeric font-medium text-foreground">{last}</span> of{' '}
            <span className="numeric font-medium text-foreground">
              {meta.total.toLocaleString()}
            </span>
          </>
        )}
      </p>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={meta.page <= 1 || isLoading}
          onClick={() => onPageChange(meta.page - 1)}
        >
          <ChevronLeft />
          Previous
        </Button>
        <span className="numeric text-sm text-muted-foreground">
          {meta.page} / {meta.totalPages}
        </span>
        <Button
          type="button"
          variant="secondary"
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
