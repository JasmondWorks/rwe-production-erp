import { redirect } from "next/navigation";

import Dashboard from "@/views/Dashboard";
import { getSessionAction } from "@/shared/auth/session";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);

  return <Dashboard name={user.name} role={user.role} />;
}
