import Link from 'next/link';

import { ROUTES } from '@/shared/config/routes';

export default function ForbiddenPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8">
      <h1 className="text-xl font-semibold">Access denied</h1>
      <p className="text-sm text-neutral-500">
        Your role does not have access to that page.
      </p>
      <Link href={ROUTES.DASHBOARD} className="text-sm underline">
        Back to dashboard
      </Link>
    </main>
  );
}
