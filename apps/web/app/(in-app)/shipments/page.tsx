import { redirect } from "next/navigation";

import Shipments from "@/views/Shipments";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Shipments" };

export default async function ShipmentsPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.SHIPMENTS)) redirect(ROUTES.UNAUTHORIZED);

  return <Shipments />;
}
