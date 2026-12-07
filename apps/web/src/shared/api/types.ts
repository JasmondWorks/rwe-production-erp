import type { PageMeta } from '@/shared/types/pagination';

/** The API's success envelope (API Contracts section 1). */
export interface ApiEnvelope<T> {
  data: T;
  meta?: PageMeta;
}

export type { PageMeta, Paged } from '@/shared/types/pagination';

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
