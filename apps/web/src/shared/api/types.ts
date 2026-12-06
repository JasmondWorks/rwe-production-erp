/** The API's success envelope (API Contracts section 1). */
export interface ApiEnvelope<T> {
  data: T;
  meta?: PageMeta;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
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

export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}
