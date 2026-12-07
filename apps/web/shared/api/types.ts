/**
 * Envelopes. The ERP API's documented shapes (API Contracts section 1) —
 * `{ data, meta }` on success, `{ error: { code, message, details, requestId } }`
 * on failure — rather than the reference project's `ApiResponse`.
 *
 * Types here are hand-written interfaces. Zod is used for FORM validation, not
 * for parsing responses: half-validated responses are worse than none.
 */

/** The contract every Server Action a hook consumes returns. */
export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string; code?: string; details?: ApiErrorDetail[] };

export interface ApiResponse<T> {
  data: T;
  meta?: PageMeta;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PageMeta;
}

export interface ApiErrorDetail {
  in?: string;
  path?: string;
  message: string;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: ApiErrorDetail[];
    requestId?: string;
  };
}

export interface QueryOptions {
  page?: number;
  limit?: number;
  q?: string;
  [key: string]: unknown;
}

export interface MessageResponse {
  message: string;
}

/** Rows the list endpoints return alongside `meta`. */
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}
