import type { ReactNode } from "react";

export interface TableColumn<T> {
  /** Stable key; also the sort key sent to the API when `sortable`. */
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-aligns and applies tabular figures. */
  numeric?: boolean;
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
