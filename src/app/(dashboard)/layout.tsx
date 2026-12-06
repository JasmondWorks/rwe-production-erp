'use client';

import type { ReactNode } from 'react';
import { redirect } from 'next/navigation';

import { Navbar } from '@/widgets/navbar';
import { useUserStore } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes';
import { FullPageSpinner } from '@/shared/ui';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const isAuthenticated = useUserStore((state) => state.isAuthenticated);
  const isHydrated = useUserStore((state) => state.isHydrated);

  if (!isHydrated) return <FullPageSpinner />;
  if (!isAuthenticated) redirect(ROUTES.LOGIN);

  return (
    <div className="flex flex-1 flex-col">
      <Navbar />
      {children}
    </div>
  );
}
