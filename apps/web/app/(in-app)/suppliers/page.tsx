import { redirect } from "next/navigation";

import Suppliers from "@/views/Suppliers";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.SUPPLIERS)) redirect(ROUTES.UNAUTHORIZED);

  return <Suppliers />;
}
