import { redirect } from "next/navigation";

import { ChangePasswordForm } from "@/features/auth/change-password";
import { getSessionAction } from "@/shared/auth/session";
import { APP_NAME } from "@/shared/config";
import { ROUTES } from "@/shared/config/routes";
import { BrandMark } from "@/shared/ui/brand-mark";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { H2, Muted } from "@/shared/ui/typography";

export const metadata = { title: "Change password" };

/**
 * Outside (in-app) deliberately: while mustChangePassword is true this is the
 * only reachable page (FFR-02), so it must not render the shell that the
 * in-app layout would bounce away from.
 */
export default async function ChangePasswordPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);

  return (
    <main className="flex min-h-full flex-1 flex-col justify-between px-4 py-6 sm:px-10 sm:py-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-body-sm font-semibold text-text-1">{APP_NAME}</span>
        </div>
        <ThemeToggle />
      </div>

      <div className="mx-auto my-auto w-full max-w-[420px] py-8">
        <div className="mb-5 space-y-1">
          <H2 className="text-h3 text-text-1">Update password</H2>
          <Muted className="text-body-sm text-text-2">
            {user.mustChangePassword
              ? "Set a new password before entering the workspace."
              : "Choose a new password for your account."}
          </Muted>
        </div>
        <div className="rounded-xl border border-card-line bg-surface p-6 sm:p-7">
          <ChangePasswordForm isForced={user.mustChangePassword} />
        </div>
      </div>

      <div className="h-4" aria-hidden />
    </main>
  );
}
