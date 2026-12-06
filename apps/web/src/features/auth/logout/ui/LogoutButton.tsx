'use client';

import { Button } from '@/shared/ui';

import { useLogoutFlow } from '../model/useLogout';

export function LogoutButton() {
  const { signOut, isLoggingOut } = useLogoutFlow();

  return (
    <Button variant="ghost" size="sm" onClick={() => void signOut()} isLoading={isLoggingOut}>
      {isLoggingOut ? 'Signing out…' : 'Sign out'}
    </Button>
  );
}
