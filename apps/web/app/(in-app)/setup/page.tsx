import { redirect } from "next/navigation";

import Setup from "@/views/Setup";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Setup" };

export default async function SetupPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.SETUP)) redirect(ROUTES.UNAUTHORIZED);

  return <Setup />;
}
