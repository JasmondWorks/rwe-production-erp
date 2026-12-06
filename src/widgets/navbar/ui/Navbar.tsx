'use client';

import Link from 'next/link';

import { LogoutButton } from '@/features/auth/logout';
import { UserAvatar, useUserStore } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes';

export function Navbar() {
  const user = useUserStore((state) => state.user);

  return (
    <header className="flex h-14 items-center justify-between border-b border-neutral-200 px-6">
      <Link href={ROUTES.DASHBOARD} className="text-sm font-semibold">
        RWE ERP
      </Link>

      <div className="flex items-center gap-3">
        {user ? (
          <>
            <UserAvatar user={user} size={28} />
            <span className="text-sm text-neutral-600">
              {user.firstName} {user.lastName}
            </span>
          </>
        ) : null}
        <LogoutButton />
      </div>
    </header>
  );
}
