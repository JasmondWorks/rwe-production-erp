import { redirect } from "next/navigation";

import { ChangePasswordForm } from "@/features/auth/change-password";
import { getSessionAction } from "@/shared/auth/session";
import { APP_NAME } from "@/shared/config";
import { ROUTES } from "@/shared/config/routes";
import { H2 } from "@/shared/ui/typography";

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
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <H2 className="mb-6 text-center text-card-title">{APP_NAME}</H2>
        <div className="rounded-lg border border-card-line bg-card-fill p-6">
          <ChangePasswordForm isForced={user.mustChangePassword} />
        </div>
      </div>
    </main>
  );
}
