import { notFound } from "next/navigation";

import DesignSystem from "@/views/DesignSystem";

export const metadata = { title: "Design system" };

/**
 * A developer tool, not part of the product surface. Public in development
 * (shared/config/routes.ts), absent in production.
 */
export default function DesignSystemPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DesignSystem />;
}
