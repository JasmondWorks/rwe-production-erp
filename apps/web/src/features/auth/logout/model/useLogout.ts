'use client';

import { useRouter } from 'next/navigation';

import { useLogout as useLogoutMutation } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes';

export function useLogoutFlow() {
  const router = useRouter();
  const { logout, isLoggingOut } = useLogoutMutation();

  const signOut = async () => {
    // onSettled clears the cache either way, so a failed call still signs out
    // locally rather than stranding the user in a half-authenticated shell.
    await logout().catch(() => undefined);
    router.replace(ROUTES.LOGIN);
    router.refresh();
  };

  return { signOut, isLoggingOut };
}
