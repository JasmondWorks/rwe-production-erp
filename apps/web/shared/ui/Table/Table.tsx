"use client";

import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "../alert";
import { Button } from "../button";
import { Skeleton } from "../skeleton";
import { P } from "../typography";
import type { TableColumn, TableSort } from "./types";

export interface TableProps<T> {
  columns: readonly TableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  caption: string;

  isLoading?: boolean;
  isError?: boolean;
  errorMessage?: string;
  onRetry?: () => void;

  sort?: TableSort;
  onSortChange?: (sort: TableSort) => void;

  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;

  onRowClick?: (row: T) => void;
  footer?: ReactNode;
}

/**
 * One table pattern for every list: loading skeleton, error with retry, empty
 * state, and server-driven sorting.
 *
 * Sorting is lifted to `onSortChange` because pagination is server-side —
 * sorting one page of rows in the browser would be a lie.
 */
export function Table<T>({
  columns,
  rows,
  rowKey,
  caption,
  isLoading = false,
  isError = false,
  errorMessage = "Something went wrong.",
  onRetry,
  sort,
  onSortChange,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  emptyAction,
  onRowClick,
  footer,
}: TableProps<T>) {
  if (isError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load {caption.toLowerCase()}</AlertTitle>
        <AlertDescription>
          <p>{errorMessage}</p>
          {onRetry ? (
            <Button type="button" variant="secondary" size="sm" className="mt-1" onClick={onRetry}>
              Retry
            </Button>
          ) : null}
        </AlertDescription>
      </Alert>
    );
  }

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2" aria-busy="true" aria-live="polite">
        <span className="sr-only">Loading {caption}</span>
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-card-line-strong bg-surface/60 px-6 py-12 text-center">
        <P className="font-medium text-text-1">{emptyTitle}</P>
        {emptyDescription ? <P className="max-w-sm text-text-3">{emptyDescription}</P> : null}
        {emptyAction ? <div className="mt-2">{emptyAction}</div> : null}
      </div>
    );
  }

  const toggleSort = (key: string) => {
    if (!onSortChange) return;
    const dir = sort?.key === key && sort.dir === "asc" ? "desc" : "asc";
    onSortChange({ key, dir });
  };

  // The row's headline on a card; falls back to the first column.
  const primary = columns.find((column) => column.primary) ?? columns[0];
  /**
   * An action cluster has no header AND no mobile label; it goes to the card's
   * footer. A header-less column that still names itself (a status badge, say)
   * is data, and gets a labelled row like everything else.
   */
  const isAction = (column: TableColumn<T>) =>
    !column.mobileLabel && (column.header === "" || column.header === undefined);
  const detailColumns = columns.filter((column) => column !== primary && !isAction(column));
  const actionColumns = columns.filter((column) => column !== primary && isAction(column));

  const labelFor = (column: TableColumn<T>) =>
    column.mobileLabel ?? (typeof column.header === "string" ? column.header : column.key);

  return (
    <div className="flex flex-col gap-3">
      {/*
        Narrow screens get one card per row. The same eight columns in a table
        are only reachable by dragging it sideways, which is the wrong
        interaction for a job done one-handed on a warehouse floor.
      */}
      <ul className="flex flex-col gap-2.5 md:hidden">
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={cn(
              "flex flex-col gap-2.5 rounded-xl border border-card-line bg-surface p-3.5",
              "transition-colors",
              onRowClick && "cursor-pointer hover:border-card-line-strong hover:bg-card-hover",
            )}
          >
            {primary ? (
              <div className="text-body text-text-1">{primary.cell(row)}</div>
            ) : null}

            {detailColumns.length > 0 ? (
              <dl className="grid grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                {detailColumns.map((column) => (
                  <div key={column.key} className="contents">
                    <dt className="text-caption text-text-3">{labelFor(column)}</dt>
                    <dd
                      className={cn(
                        "text-body-sm text-text-1",
                        column.numeric && "numeric justify-self-end",
                      )}
                    >
                      {column.cell(row)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}

            {actionColumns.length > 0 ? (
              <div className="flex flex-wrap justify-end gap-2 border-t border-card-line pt-2.5">
                {actionColumns.map((column) => (
                  <div key={column.key}>{column.cell(row)}</div>
                ))}
              </div>
            ) : null}
          </li>
        ))}
      </ul>

      {/* Wide tables scroll inside their own container, so the page body never
          scrolls horizontally. */}
      <div className="hidden w-full overflow-x-auto rounded-xl border border-card-line bg-surface md:block">
        <table className="w-full caption-bottom border-collapse text-body-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="bg-card-fill [&_tr]:border-b [&_tr]:border-card-line">
            <tr>
              {columns.map((column) => {
                const isSorted = sort?.key === column.key;
                const SortIcon = !isSorted
                  ? ChevronsUpDown
                  : sort.dir === "asc"
                    ? ArrowUp
                    : ArrowDown;

                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      isSorted ? (sort.dir === "asc" ? "ascending" : "descending") : undefined
                    }
                    className={cn(
                      "h-10 px-4 text-left align-middle text-[12px] font-medium tracking-[0.02em] whitespace-nowrap text-text-3",
                      column.numeric && "text-right",
                    )}
                  >
                    {column.sortable && onSortChange ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column.key)}
                        className={cn(
                          "inline-flex cursor-pointer items-center gap-1 rounded-sm font-medium transition-colors",
                          "hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                          column.numeric && "flex-row-reverse",
                          isSorted && "text-text-1",
                        )}
                      >
                        {column.header}
                        <SortIcon className="size-3.5" aria-hidden />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="[&_tr:last-child]:border-0">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={cn(
                  "border-b border-card-line transition-colors hover:bg-card-hover/70",
                  onRowClick && "cursor-pointer",
                )}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-4 py-3 align-middle text-text-1",
                      column.numeric && "numeric text-right",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {footer}
    </div>
  );
}
