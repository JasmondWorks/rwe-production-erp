'use client';

import type { ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { Skeleton } from '@/shared/ui/skeleton';
import { cn } from '@/shared/utils/cn';

import { EmptyState } from './empty-state';
import { ErrorState } from './error-state';

export interface DataTableColumn<T> {
  /** Stable key; also the sort key sent to the API when `sortable`. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-aligns and applies tabular figures. */
  numeric?: boolean;
  sortable?: boolean;
  className?: string;
  headerClassName?: string;
}

export interface DataTableSort {
  key: string;
  dir: 'asc' | 'desc';
}

export interface DataTableProps<T> {
  columns: readonly DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  caption: string;

  isLoading?: boolean;
  isError?: boolean;
  onRetry?: () => void;

  sort?: DataTableSort;
  onSortChange?: (sort: DataTableSort) => void;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;

  onRowClick?: (row: T) => void;
  footer?: ReactNode;
}

/**
 * One table pattern for every list in the product: loading skeleton, error with
 * retry, empty state, and server-driven sorting. Sorting is lifted out as
 * `onSortChange` because pagination is server-side — sorting one page of rows
 * in the browser would be a lie.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  isLoading = false,
  isError = false,
  onRetry,
  sort,
  onSortChange,
  emptyTitle = 'Nothing here yet',
  emptyDescription,
  emptyAction,
  onRowClick,
  footer,
}: DataTableProps<T>) {
  if (isError) {
    return <ErrorState onRetry={onRetry} />;
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading {caption}</span>
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-11 w-full" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        action={emptyAction}
      />
    );
  }

  const toggleSort = (key: string) => {
    if (!onSortChange) return;
    const dir = sort?.key === key && sort.dir === 'asc' ? 'desc' : 'asc';
    onSortChange({ key, dir });
  };

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <caption className="sr-only">{caption}</caption>
        <TableHeader>
          <TableRow>
            {columns.map((column) => {
              const isSorted = sort?.key === column.key;
              const SortIcon = !isSorted
                ? ChevronsUpDown
                : sort.dir === 'asc'
                  ? ArrowUp
                  : ArrowDown;

              return (
                <TableHead
                  key={column.key}
                  data-numeric={column.numeric || undefined}
                  aria-sort={
                    isSorted ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined
                  }
                  className={column.headerClassName}
                >
                  {column.sortable && onSortChange ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className={cn(
                        'inline-flex items-center gap-1 rounded-sm font-medium',
                        'hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                        column.numeric && 'flex-row-reverse',
                        isSorted && 'text-foreground',
                      )}
                    >
                      {column.header}
                      <SortIcon className="size-3.5" aria-hidden />
                    </button>
                  ) : (
                    column.header
                  )}
                </TableHead>
              );
            })}
          </TableRow>
        </TableHeader>

        <TableBody>
          {rows.map((row) => (
            <TableRow
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={cn(onRowClick && 'cursor-pointer')}
            >
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  data-numeric={column.numeric || undefined}
                  className={column.className}
                >
                  {column.cell(row)}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {footer}
    </div>
  );
}
