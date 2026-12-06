import type { ReactNode } from 'react';

import { requireUser } from '@/entities/user/server';
import { AppHeader, AppSidebar } from '@/widgets/app-shell';

/**
 * A Server Component: it resolves the session once per navigation and redirects
 * on 401 or while a password change is pending. No whole-app "checking auth"
 * spinner — the gate is decided before anything renders.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireUser();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader user={user} />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar role={user.role} />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
