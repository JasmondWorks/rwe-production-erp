import { redirect } from "next/navigation";

import Manufacturers from "@/views/Manufacturers";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Manufacturers" };

export default async function ManufacturersPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.MANUFACTURERS)) redirect(ROUTES.UNAUTHORIZED);

  return <Manufacturers />;
}
