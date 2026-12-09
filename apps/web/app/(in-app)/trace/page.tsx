import { Suspense } from "react";
import { redirect } from "next/navigation";

import Trace from "@/views/Trace";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import { Loader } from "@/shared/ui/loader";

export const metadata = { title: "Trace & Recall" };

export default async function TracePage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.TRACE)) redirect(ROUTES.UNAUTHORIZED);

  // Trace reads ?code= through nuqs, which needs a Suspense boundary or the
  // build fails on prerender.
  return (
    <Suspense fallback={<Loader />}>
      <Trace />
    </Suspense>
  );
}
