"use server";

import { apiClient } from "@/shared/lib/api-client";
import type { ApiResponse } from "@/shared/api/types";

import type { SessionUser } from "./types";

/**
 * Auth plumbing, deliberately in shared/ rather than entities/user.
 *
 * In the reference architecture identity comes from decoding the access token,
 * so AuthProvider needs no entity. This backend's session cookie carries no
 * claims, so identity is read from /auth/me — but "who am I" is still auth
 * plumbing, not user management, and keeping it here is what lets shared/ stay
 * dependency-free.
 *
 * Deliberately NOT wrapped in withSafeAction: an unauthenticated read is an
 * answer, not an error.
 */
export async function getSessionAction(): Promise<SessionUser | null> {
  try {
    const response = await apiClient<ApiResponse<{ user: SessionUser }>>("/auth/me", {
      method: "GET",
      noRedirect: true,
    });
    return response.data.user;
  } catch {
    return null;
  }
}

export async function endSessionAction(): Promise<void> {
  try {
    await apiClient<void>("/auth/logout", { method: "POST", noRedirect: true });
  } catch {
    // Signing out locally must succeed even if the server call fails.
  }
}
