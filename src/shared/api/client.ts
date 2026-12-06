import axios, {
  AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from 'axios';

import { AUTH_ENDPOINTS } from '@/shared/constants';
import { env } from '@/shared/config/env';
import { ROUTES } from '@/shared/config/routes';

import { tokenManager } from './tokenManager';

interface RetriableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean;
  /** Set on the refresh call itself so it never recurses through the 401 handler. */
  _skipAuthRefresh?: boolean;
}

/** The only Axios instance in the project. Configure it here — never create another. */
export const apiClient = axios.create({
  baseURL: env.NEXT_PUBLIC_API_URL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

apiClient.interceptors.request.use((config) => {
  const token = tokenManager.get();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string> | null = null;

/**
 * Exchanges the httpOnly refresh cookie for a fresh access token. Concurrent
 * callers share one in-flight request.
 */
export function refreshAccessToken(): Promise<string> {
  refreshPromise ??= apiClient
    .post<{ accessToken: string }>(
      AUTH_ENDPOINTS.REFRESH,
      undefined,
      { _skipAuthRefresh: true } as AxiosRequestConfig,
    )
    .then(({ data }) => {
      tokenManager.set(data.accessToken);
      return data.accessToken;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const config = error.config as RetriableConfig | undefined;

    const isAuthFailure = error.response?.status === 401;
    const isRetriable =
      config !== undefined && !config._retried && !config._skipAuthRefresh;

    if (!isAuthFailure || !isRetriable) {
      return Promise.reject(error);
    }

    config._retried = true;

    try {
      await refreshAccessToken();
      return apiClient(config);
    } catch (refreshError) {
      tokenManager.clear();
      if (typeof window !== 'undefined') {
        window.location.assign(ROUTES.LOGIN);
      }
      return Promise.reject(refreshError);
    }
  },
);
