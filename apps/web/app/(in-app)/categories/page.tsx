import { redirect } from "next/navigation";

import Categories from "@/views/Categories";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.CATEGORIES)) redirect(ROUTES.UNAUTHORIZED);

  return <Categories />;
}
