import 'server-only';

import { cookies } from 'next/headers';
import type { ZodType } from 'zod';

import { API_BASE_PATH, apiInternalUrl } from '@/shared/config/env';

import { ApiError } from './api-error';
import type { ApiEnvelope, ApiErrorBody } from './types';
import { validate } from './validate';

/**
 * Server Components talk to the API directly at API_INTERNAL_URL, forwarding
 * the incoming session cookie — the request never leaves the server, so there
 * is no browser to carry the cookie for us.
 */
export async function serverApi<T>(
  path: string,
  schema: ZodType<T>,
  init?: RequestInit,
): Promise<T> {
  const cookieHeader = (await cookies()).toString();

  const response = await fetch(`${apiInternalUrl()}${API_BASE_PATH}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      'Content-Type': 'application/json',
      ...(cookieHeader ? { cookie: cookieHeader } : {}),
    },
    // Session-scoped data must never land in a shared cache.
    cache: 'no-store',
  });

  if (response.status === 204) return undefined as T;

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ApiErrorBody | null;
    throw new ApiError(
      body?.error?.code ?? 'INTERNAL_ERROR',
      response.status,
      body?.error?.message ?? response.statusText,
      body?.error?.details ?? [],
      body?.error?.requestId,
    );
  }

  const envelope = (await response.json()) as ApiEnvelope<T>;
  return validate(schema, envelope?.data, `serverApi ${path}`);
}
