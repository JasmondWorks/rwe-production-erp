import { redirect } from "next/navigation";

import Deliveries from "@/views/Deliveries";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Deliveries" };

export default async function DeliveriesPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.DELIVERIES)) redirect(ROUTES.UNAUTHORIZED);

  // Only ADMIN and STORE record arrivals (FRD section 2).
  return <Deliveries canRecord={user.role === "ADMIN" || user.role === "STORE"} />;
}
