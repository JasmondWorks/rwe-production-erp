import { redirect } from "next/navigation";

import Components from "@/views/Components";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Components" };

export default async function ComponentsPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.COMPONENTS)) redirect(ROUTES.UNAUTHORIZED);

  return <Components />;
}
