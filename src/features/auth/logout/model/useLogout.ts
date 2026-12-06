'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { userApi, useUserStore } from '@/entities/user';
import { tokenManager } from '@/shared/api/tokenManager';
import { ROUTES } from '@/shared/config/routes';

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const clearUser = useUserStore((state) => state.clearUser);

  const mutation = useMutation({
    mutationFn: () => userApi.logout(),
    onSettled: () => {
      tokenManager.clear();
      clearUser();
      queryClient.clear();
      router.replace(ROUTES.LOGIN);
    },
  });

  return { logout: () => mutation.mutate(), isLoggingOut: mutation.isPending };
}
