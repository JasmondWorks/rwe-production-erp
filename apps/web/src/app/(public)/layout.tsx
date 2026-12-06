import type { ReactNode } from 'react';

import { APP_NAME } from '@/shared/config/env';

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-center text-lg font-semibold text-foreground">
          {APP_NAME}
        </h1>
        <div className="card-surface p-6">{children}</div>
      </div>
    </main>
  );
}
