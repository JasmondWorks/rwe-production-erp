'use client';

import { useQuery } from '@tanstack/react-query';

import { useUserStore } from '../model/userStore';
import type { UserProfile } from '../model/types';
import { userApi } from './userApi';

export const userKeys = {
  all: ['user'] as const,
  profile: () => [...userKeys.all, 'profile'] as const,
};

export function useProfileQuery(enabled = true) {
  const setUser = useUserStore((state) => state.setUser);

  return useQuery<UserProfile>({
    queryKey: userKeys.profile(),
    enabled,
    queryFn: async () => {
      const profile = await userApi.getProfile();
      setUser(profile);
      return profile;
    },
  });
}
