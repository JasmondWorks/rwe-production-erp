/**
 * Pagination shape, kept out of shared/api so presentational components can
 * type against it without importing the API layer.
 */
export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}
