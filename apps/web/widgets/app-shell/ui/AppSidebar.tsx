"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { roleCanAccess, type Role } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";

interface NavItem {
  href: string;
  label: string;
}

/**
 * Five links: the two daily flows, the question they exist to answer, and the
 * master data behind them. Everything master-data lives under /setup rather
 * than competing here — it is edited rarely, and a nav that lists it all makes
 * the two things people do every day harder to find.
 */
const NAV_ITEMS: readonly NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Dashboard" },
  { href: ROUTES.INVENTORY, label: "Inventory" },
  { href: ROUTES.PRODUCTION, label: "Production" },
  { href: ROUTES.TRACE, label: "Trace" },
  { href: ROUTES.SETUP, label: "Setup" },
];

/** Navigation filtered by role (FFR-03) — a hint only; the API still enforces. */
export function AppSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const visible = NAV_ITEMS.filter((item) => roleCanAccess(role, item.href));

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        "flex gap-1 overflow-x-auto border-b border-card-line bg-sidebar-bg px-4 py-2",
        "md:w-56 md:shrink-0 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:px-3 md:py-4",
      )}
    >
      {visible.map((item) => {
        const isActive =
          item.href === ROUTES.DASHBOARD
            ? pathname === ROUTES.DASHBOARD
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-md px-3 py-2 text-body-sm transition-colors",
              isActive
                ? "bg-accent-tint font-medium text-accent"
                : "text-text-2 hover:bg-card-hover hover:text-text-1",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
