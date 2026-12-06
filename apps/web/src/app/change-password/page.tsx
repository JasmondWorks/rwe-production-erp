import { redirect } from 'next/navigation';

import { ChangePasswordForm } from '@/features/auth/change-password';
import { getCurrentUser } from '@/entities/user/server';
import { APP_NAME } from '@/shared/config/env';
import { ROUTES } from '@/shared/config/routes';

export const metadata = { title: 'Change password' };

/**
 * Lives outside (app) deliberately: while mustChangePassword is true this is
 * the only reachable page (FFR-02), so it must not render the app shell that
 * requireUser() would bounce away from.
 */
export default async function ChangePasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect(ROUTES.LOGIN);

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-center text-lg font-semibold text-foreground">
          {APP_NAME}
        </h1>
        <div className="card-surface p-6">
          <ChangePasswordForm isForced={user.mustChangePassword} />
        </div>
      </div>
    </main>
  );
}
