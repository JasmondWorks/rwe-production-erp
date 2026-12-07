import { redirect } from "next/navigation";

import Stock from "@/views/Stock";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Stock" };

export default async function StockPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.STOCK)) redirect(ROUTES.UNAUTHORIZED);

  return <Stock />;
}
