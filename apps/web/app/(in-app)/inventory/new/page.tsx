import { redirect } from "next/navigation";

import AddToInventory from "@/views/AddToInventory";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Add to inventory" };

export default async function AddToInventoryPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  // Intake is RECEIPTS — admin and store only. Production reads the shelf.
  if (!roleCanAccess(user.role, ROUTES.INVENTORY_NEW)) redirect(ROUTES.UNAUTHORIZED);

  return <AddToInventory />;
}
