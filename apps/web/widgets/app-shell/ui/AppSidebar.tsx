"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import {
  Boxes,
  CircuitBoard,
  Factory,
  LayoutDashboard,
  ScanSearch,
  Truck,
} from "lucide-react";

import { roleCanAccess, type Role } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";

interface NavItem {
  href: string;
  label: string;
  /** Six items across a phone leaves ~60px each; the full label truncates. */
  short: string;
  icon: ComponentType<{ className?: string }>;
}

/**
 * Six links. Users is deliberately absent: it administers WHO uses the system
 * rather than being one of the flows the system is for, so it lives in the
 * header account menu where account-level things belong.
 */
const NAV_ITEMS: readonly NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { href: ROUTES.INVENTORY, label: "Inventory", short: "Stock", icon: Boxes },
  { href: ROUTES.SOURCES, label: "Parts Sources", short: "Sources", icon: Truck },
  { href: ROUTES.PRODUCTION, label: "Production", short: "Runs", icon: Factory },
  { href: ROUTES.PRODUCTS, label: "Products", short: "Products", icon: CircuitBoard },
  { href: ROUTES.TRACE, label: "Trace & Recall", short: "Trace", icon: ScanSearch },
];

/** Navigation filtered by role (FFR-03) — a hint only; the API still enforces. */
export function AppSidebar({ role }: { role: Role }) {
  const pathname = usePathname();
  const visible = NAV_ITEMS.filter((item) => roleCanAccess(role, item.href));

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        // Phone: a fixed six-up row of icons with their labels beneath, so
        // nothing scrolls out of reach. Desktop: a conventional rail.
        "grid grid-cols-6 gap-0.5 border-b border-card-line bg-sidebar-bg px-2 py-1.5",
        "md:flex md:w-56 md:shrink-0 md:flex-col md:gap-1 md:border-r md:border-b-0 md:px-3 md:py-4",
      )}
    >
      {visible.map((item) => {
        const isActive =
          item.href === ROUTES.DASHBOARD
            ? pathname === ROUTES.DASHBOARD
            : pathname.startsWith(item.href);

        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-col items-center gap-1 rounded-md px-1 py-1.5 text-center",
              "text-[11px] leading-tight transition-colors",
              "md:flex-row md:gap-2.5 md:px-3 md:py-2 md:text-left md:text-body-sm",
              isActive
                ? "bg-accent-tint font-medium text-accent"
                : "text-text-2 hover:bg-card-hover hover:text-text-1",
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className="w-full truncate md:hidden">{item.short}</span>
            <span className="hidden md:inline">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
