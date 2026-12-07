import { redirect } from "next/navigation";

import Users from "@/views/Users";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Users" };

export default async function UsersPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  // A guest gets /login; an authenticated user lacking the role gets
  // /unauthorized — different problems for the user.
  if (!roleCanAccess(user.role, ROUTES.USERS)) redirect(ROUTES.UNAUTHORIZED);

  return <Users />;
}
