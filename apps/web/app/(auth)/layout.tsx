import type { ReactNode } from "react";

import { APP_NAME } from "@/shared/config";
import { H2, Muted } from "@/shared/ui/typography";

/** Unauthenticated chrome. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <H2 className="text-card-title">{APP_NAME}</H2>
          <Muted>Sign in to continue</Muted>
        </div>
        <div className="rounded-lg border border-card-line bg-card-fill p-6">
          {children}
        </div>
      </div>
    </main>
  );
}
