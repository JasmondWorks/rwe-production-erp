import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import type { UserProfile } from './types';

interface UserState {
  user: UserProfile | null;
  isAuthenticated: boolean;
  /** True once auth bootstrap has completed, whatever the outcome. */
  isHydrated: boolean;

  setUser: (user: UserProfile) => void;
  clearUser: () => void;
  setHydrated: () => void;
}

export const useUserStore = create<UserState>()(
  devtools(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isHydrated: false,

      setUser: (user) => set({ user, isAuthenticated: true }, false, 'setUser'),
      clearUser: () =>
        set({ user: null, isAuthenticated: false }, false, 'clearUser'),
      setHydrated: () => set({ isHydrated: true }, false, 'setHydrated'),
    }),
    { name: 'user-store' },
  ),
);
