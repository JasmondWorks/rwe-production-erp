import { redirect } from "next/navigation";

import RecordDelivery from "@/views/RecordDelivery";
import { getSessionAction } from "@/shared/auth/session";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Record delivery" };

export default async function RecordDeliveryPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (user.role !== "ADMIN" && user.role !== "STORE") redirect(ROUTES.UNAUTHORIZED);

  return <RecordDelivery />;
}
