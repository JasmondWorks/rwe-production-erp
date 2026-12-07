import { redirect } from "next/navigation";

import Distributors from "@/views/Distributors";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Distributors" };

export default async function DistributorsPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.DISTRIBUTORS)) redirect(ROUTES.UNAUTHORIZED);

  return <Distributors />;
}
