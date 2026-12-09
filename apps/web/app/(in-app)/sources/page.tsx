import { redirect } from "next/navigation";

import PartsSources from "@/views/PartsSources";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Parts Sources" };

export default async function PartsSourcesPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.SOURCES)) redirect(ROUTES.UNAUTHORIZED);

  return <PartsSources />;
}
