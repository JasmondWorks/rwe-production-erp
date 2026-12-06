'use client';

import { Button } from '@/shared/ui';

import { useLogout } from '../model/useLogout';

export function LogoutButton() {
  const { logout, isLoggingOut } = useLogout();

  return (
    <Button variant="ghost" size="sm" onClick={logout} isLoading={isLoggingOut}>
      Sign out
    </Button>
  );
}
