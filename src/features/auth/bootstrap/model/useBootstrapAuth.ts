'use client';

import { useEffect, useRef } from 'react';

import { refreshAccessToken } from '@/shared/api/client';
import { tokenManager } from '@/shared/api/tokenManager';
import { userApi, useUserStore } from '@/entities/user';

/**
 * Runs once per page load. The httpOnly refresh cookie is sent automatically,
 * so a successful refresh restores the in-memory access token and the profile.
 * Either outcome marks the store hydrated so protected layouts can render.
 */
export function useBootstrapAuth(): { isHydrated: boolean } {
  const isHydrated = useUserStore((state) => state.isHydrated);
  const setUser = useUserStore((state) => state.setUser);
  const clearUser = useUserStore((state) => state.clearUser);
  const setHydrated = useUserStore((state) => state.setHydrated);

  const hasRun = useRef(false);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;

    void (async () => {
      try {
        await refreshAccessToken();
        setUser(await userApi.getProfile());
      } catch {
        tokenManager.clear();
        clearUser();
      } finally {
        setHydrated();
      }
    })();
  }, [setUser, clearUser, setHydrated]);

  return { isHydrated };
}
