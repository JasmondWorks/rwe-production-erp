import { redirect } from "next/navigation";

import { DeliveryDetail } from "@/features/deliveries/delivery-detail";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Delivery" };

export default async function DeliveryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.DELIVERIES)) redirect(ROUTES.UNAUTHORIZED);

  const { id } = await params;
  return <DeliveryDetail deliveryId={id} />;
}
