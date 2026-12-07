import { redirect } from "next/navigation";

import { RunDetail } from "@/features/production/run-detail";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Production run" };

export default async function RunDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.PRODUCTION)) redirect(ROUTES.UNAUTHORIZED);

  const { id } = await params;
  return (
    <RunDetail
      runId={id}
      canAct={user.role === "ADMIN" || user.role === "PRODUCTION"}
    />
  );
}
