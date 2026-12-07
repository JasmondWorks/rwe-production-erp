import { redirect } from "next/navigation";

import ProductDetail from "@/views/ProductDetail";
import { getSessionAction } from "@/shared/auth/session";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Product" };

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  if (!roleCanAccess(user.role, ROUTES.PRODUCTS)) redirect(ROUTES.UNAUTHORIZED);

  const { id } = await params;
  // Only ADMIN edits a BOM; everyone else sees it read-only.
  return <ProductDetail productId={id} canManage={user.role === "ADMIN"} />;
}
