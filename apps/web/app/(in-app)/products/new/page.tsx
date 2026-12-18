import { redirect } from "next/navigation";

import ProductNew from "@/views/ProductNew";
import { getSessionAction } from "@/shared/auth/session";
import { ROUTES } from "@/shared/config/routes";

export const metadata = { title: "Add to catalogue" };

export default async function ProductNewPage() {
  const user = await getSessionAction();
  if (!user) redirect(ROUTES.LOGIN);
  // Creating a product is ADMIN-only (FRD section 2) — unlike /products
  // itself, which STORE and PRODUCTION can also read.
  if (user.role !== "ADMIN") redirect(ROUTES.UNAUTHORIZED);

  return <ProductNew />;
}
