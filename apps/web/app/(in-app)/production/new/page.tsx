import { redirect } from "next/navigation";

import StartRun from "@/views/StartRun";
import { getSessionAction } from "@/shared/auth/session";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Start production batch" };

export default async function StartRunPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (user.role !== "ADMIN" && user.role !== "PRODUCTION") redirect(ROUTES.UNAUTHORIZED);

  return <StartRun />;
}
