import type { ReactNode } from "react";

export interface TableColumn<T> {
  /** Stable key; also the sort key sent to the API when `sortable`. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-aligns and applies tabular figures. */
  numeric?: boolean;
  /**
   * The row's headline on narrow screens, rendered without a label. Falls back
   * to the first column when no column claims it.
   */
  primary?: boolean;
  /** Label for the stacked card layout when `header` is not plain text. */
  mobileLabel?: string;
  sortable?: boolean;
  className?: string;
}

export interface TableSort {
  key: string;
  dir: "asc" | "desc";
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
