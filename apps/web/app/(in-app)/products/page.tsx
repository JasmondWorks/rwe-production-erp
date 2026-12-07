import { redirect } from "next/navigation";

import Products from "@/views/Products";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Products" };

export default async function ProductsPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.PRODUCTS)) redirect(ROUTES.UNAUTHORIZED);

  return <Products />;
}
