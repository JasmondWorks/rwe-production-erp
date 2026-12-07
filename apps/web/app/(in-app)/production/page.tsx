import { redirect } from "next/navigation";

import Production from "@/views/Production";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Production" };

export default async function ProductionPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.PRODUCTION)) redirect(ROUTES.UNAUTHORIZED);

  // Only ADMIN and PRODUCTION act on runs (FRD section 2).
  return <Production canStart={user.role === "ADMIN" || user.role === "PRODUCTION"} />;
}
