"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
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
  X,
} from "lucide-react";

import { APP_NAME } from "@/shared/config";
import { roleCanAccess, type Role } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import { cn } from "@/shared/lib/utils";
import { BrandMark } from "@/shared/ui/brand-mark";

interface NavItem {
  href: string;
  label: string;
  group: "operations" | "catalog";
  icon: ComponentType<{ className?: string }>;
}

/**
 * Six links. Users is deliberately absent: it administers WHO uses the system
 * rather than being one of the flows the system is for, so it lives in the
 * header account menu where account-level things belong.
 */
const NAV_ITEMS: readonly NavItem[] = [
  { href: ROUTES.DASHBOARD, label: "Dashboard", group: "operations", icon: LayoutDashboard },
  { href: ROUTES.INVENTORY, label: "Inventory", group: "operations", icon: Boxes },
  { href: ROUTES.PRODUCTION, label: "Production", group: "operations", icon: Factory },
  { href: ROUTES.TRACE, label: "Trace & Recall", group: "operations", icon: ScanSearch },
  { href: ROUTES.SOURCES, label: "Parts Sources", group: "catalog", icon: Truck },
  { href: ROUTES.PRODUCTS, label: "Products", group: "catalog", icon: CircuitBoard },
];

function NavLink({
  item,
  isActive,
  onNavigate,
}: {
  item: NavItem;
  isActive: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-body-sm transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        isActive
          ? "border-sidebar-border bg-sidebar-active font-medium text-sidebar-fg"
          : "border-transparent text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-fg",
      )}
    >
      {isActive ? (
        <span
          aria-hidden
          className="absolute top-2 bottom-2 left-0 w-0.5 rounded-r-full bg-accent"
        />
      ) : null}
      <Icon
        className={cn("size-4 shrink-0", isActive ? "text-accent" : "text-sidebar-muted")}
        aria-hidden
      />
      <span>{item.label}</span>
    </Link>
  );
}

function SidebarBrand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href={ROUTES.DASHBOARD}
      onClick={onNavigate}
      className="flex min-w-0 items-center gap-2.5 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <BrandMark />
      <div className="min-w-0">
        <span className="block truncate text-body-sm font-semibold tracking-tight text-sidebar-fg">
          {APP_NAME}
        </span>
        <span className="block truncate text-[11px] leading-tight text-sidebar-muted">
          Assembly &amp; traceability
        </span>
      </div>
    </Link>
  );
}

function SidebarNavList({
  visible,
  pathname,
  onNavigate,
}: {
  visible: readonly NavItem[];
  pathname: string;
  onNavigate?: () => void;
}) {
  const isRouteActive = (href: string) =>
    href === ROUTES.DASHBOARD ? pathname === ROUTES.DASHBOARD : pathname.startsWith(href);

  const ops = visible.filter((item) => item.group === "operations");
  const catalog = visible.filter((item) => item.group === "catalog");

  return (
    <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
      {ops.length > 0 ? (
        <div className="flex flex-col gap-1">
          <span className="px-3 pb-1 text-[11.5px] font-medium text-sidebar-muted">
            Floor operations
          </span>
          {ops.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={isRouteActive(item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : null}

      {catalog.length > 0 ? (
        <div className="flex flex-col gap-1 border-t border-sidebar-border pt-4">
          <span className="px-3 pb-1 text-[11.5px] font-medium text-sidebar-muted">
            Catalog &amp; partners
          </span>
          {catalog.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              isActive={isRouteActive(item.href)}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ) : null}
    </nav>
  );
}

/**
 * Navigation filtered by role (FFR-03) — a hint only; the API still enforces.
 * Desktop renders a sticky dark-ink rail; mobile slides in as a viewport drawer.
 */
export function AppSidebar({
  role,
  mobileOpen = false,
  onMobileOpenChange,
}: {
  role: Role;
  mobileOpen?: boolean;
  onMobileOpenChange?: (open: boolean) => void;
}) {
  const pathname = usePathname();
  const visible = NAV_ITEMS.filter((item) => roleCanAccess(role, item.href));

  return (
    <>
      {/* Desktop persistent rail */}
      <aside className="hidden border-r border-sidebar-border bg-sidebar-bg text-sidebar-fg md:sticky md:top-0 md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col">
        <div className="flex h-14 items-center border-b border-sidebar-border px-4">
          <SidebarBrand />
        </div>
        <SidebarNavList visible={visible} pathname={pathname} />
      </aside>

      {/* Mobile slide-in drawer */}
      <DialogPrimitive.Root open={mobileOpen} onOpenChange={onMobileOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay
            className={cn(
              "fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] md:hidden",
              "data-[state=open]:animate-in data-[state=closed]:animate-out",
              "data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0 duration-200",
            )}
          />
          <DialogPrimitive.Content
            aria-label="Mobile navigation"
            className={cn(
              "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar-bg text-sidebar-fg outline-none md:hidden",
              "data-[state=open]:animate-in data-[state=closed]:animate-out",
              "data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left duration-200",
            )}
          >
            <DialogPrimitive.Title className="sr-only">Navigation menu</DialogPrimitive.Title>
            <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-4">
              <SidebarBrand onNavigate={() => onMobileOpenChange?.(false)} />
              <DialogPrimitive.Close
                aria-label="Close navigation menu"
                className="flex size-9 cursor-pointer items-center justify-center rounded-lg text-sidebar-muted transition-colors hover:bg-sidebar-hover hover:text-sidebar-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <X className="size-4" aria-hidden />
              </DialogPrimitive.Close>
            </div>
            <SidebarNavList
              visible={visible}
              pathname={pathname}
              onNavigate={() => onMobileOpenChange?.(false)}
            />
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </>
  );
}
