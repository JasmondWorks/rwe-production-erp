import Link from 'next/link';

import { ROUTES } from '@/shared/config/routes';

export const metadata = { title: 'Not allowed' };

export default function UnauthorizedPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <h1 className="text-xl font-semibold text-foreground">Not allowed</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        Your role does not have access to that page. Ask an administrator if you
        think this is wrong.
      </p>
      <Link
        href={ROUTES.DASHBOARD}
        className="text-sm font-medium text-brand-primary underline"
      >
        Back to dashboard
      </Link>
    </main>
  );
}
