import { redirect } from "next/navigation";

import Inventory from "@/views/Inventory";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.INVENTORY)) redirect(ROUTES.UNAUTHORIZED);

  return <Inventory />;
}
