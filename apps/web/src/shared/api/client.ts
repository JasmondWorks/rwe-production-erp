import axios, {
  type AxiosRequestConfig,
  type AxiosResponse,
  isAxiosError,
} from 'axios';
import type { ZodType } from 'zod';

import { API_BASE_PATH } from '@/shared/config/env';

import { ApiError } from './api-error';
import type { ApiEnvelope, ApiErrorBody, PageMeta, Paged } from './types';
import { validate } from './validate';

/**
 * The only Axios instance in the project. Relative baseURL: Next.js rewrites
 * /api/v1/* to Express, so this is same-origin and the httpOnly erp_session
 * cookie rides along without any CORS configuration.
 */
const instance = axios.create({
  baseURL: API_BASE_PATH,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

function toApiError(error: unknown): ApiError {
  if (isAxiosError(error)) {
    const body = error.response?.data as ApiErrorBody | undefined;

    if (body?.error) {
      return new ApiError(
        body.error.code,
        error.response?.status ?? 0,
        body.error.message,
        body.error.details ?? [],
        body.error.requestId,
      );
    }

    if (error.code === 'ERR_NETWORK') {
      return new ApiError('NETWORK_ERROR', 0, 'Could not reach the server.');
    }

    return new ApiError(
      'INTERNAL_ERROR',
      error.response?.status ?? 0,
      error.message,
    );
  }

  return new ApiError('INTERNAL_ERROR', 0, 'Unexpected error');
}

async function request<T>(
  schema: ZodType<T>,
  config: AxiosRequestConfig,
  context: string,
): Promise<T> {
  let response: AxiosResponse<ApiEnvelope<T>>;

  try {
    response = await instance.request<ApiEnvelope<T>>(config);
  } catch (error) {
    throw toApiError(error);
  }

  // 204 carries no body.
  if (response.status === 204) return undefined as T;

  return validate(schema, response.data?.data, context);
}

/**
 * A paginated read: unwraps `meta` alongside the rows so a table can page
 * without a second call shape.
 */
async function requestPaged<T>(
  schema: ZodType<T>,
  config: AxiosRequestConfig,
  context: string,
): Promise<Paged<T>> {
  let response: AxiosResponse<ApiEnvelope<T[]>>;

  try {
    response = await instance.request<ApiEnvelope<T[]>>(config);
  } catch (error) {
    throw toApiError(error);
  }

  const rows = Array.isArray(response.data?.data) ? response.data.data : [];
  const meta: PageMeta =
    response.data?.meta ?? { page: 1, limit: rows.length, total: rows.length, totalPages: 1 };

  return {
    items: rows.map((row, index) => validate(schema, row, `${context}[${index}]`)),
    meta,
  };
}

/** Every call passes its schema, so responses are typed without casting. */
export const api = {
  get: <T>(url: string, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    request(schema, { ...config, method: 'GET', url }, `GET ${url}`),

  getPaged: <T>(url: string, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    requestPaged(schema, { ...config, method: 'GET', url }, `GET ${url}`),

  post: <T>(url: string, data: unknown, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    request(schema, { ...config, method: 'POST', url, data }, `POST ${url}`),

  patch: <T>(url: string, data: unknown, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    request(schema, { ...config, method: 'PATCH', url, data }, `PATCH ${url}`),

  put: <T>(url: string, data: unknown, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    request(schema, { ...config, method: 'PUT', url, data }, `PUT ${url}`),

  delete: <T>(url: string, schema: ZodType<T>, config?: AxiosRequestConfig) =>
    request(schema, { ...config, method: 'DELETE', url }, `DELETE ${url}`),
};
