import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { getSessionAction } from "@/shared/auth/session";
import { ROUTES } from "@/shared/config/routes";
import { AppHeader, AppSidebar } from "@/widgets/app-shell";

/**
 * The app shell. A Server Component, so the auth gate is decided before
 * anything renders — middleware can only see WHETHER a session cookie exists,
 * so role and mustChangePassword are resolved here.
 */
export default async function InAppLayout({ children }: { children: ReactNode }) {
  const user = await getSessionAction();

  if (!user) redirect(ROUTES.LOGIN);
  if (user.mustChangePassword) redirect(ROUTES.CHANGE_PASSWORD);

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader />
      <div className="flex flex-1 flex-col md:flex-row">
        <AppSidebar role={user.role} />
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
