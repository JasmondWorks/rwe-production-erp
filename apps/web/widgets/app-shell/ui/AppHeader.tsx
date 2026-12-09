"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, ScanSearch } from "lucide-react";

import { APP_NAME } from "@/shared/config";
import { ROUTES } from "@/shared/config/routes";
import { BrandMark } from "@/shared/ui/brand-mark";
import { Button } from "@/shared/ui/button";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";

import { AccountMenu } from "./AccountMenu";

const SECTION_TITLES: ReadonlyArray<{ prefix: string; label: string }> = [
  { prefix: ROUTES.INVENTORY, label: "Inventory" },
  { prefix: ROUTES.SOURCES, label: "Parts Sources" },
  { prefix: ROUTES.PRODUCTION, label: "Production" },
  { prefix: ROUTES.PRODUCTS, label: "Products" },
  { prefix: ROUTES.TRACE, label: "Trace & Recall" },
  { prefix: ROUTES.USERS, label: "Users" },
];

function resolveSectionLabel(pathname: string): string {
  if (pathname === ROUTES.DASHBOARD) return "Operations overview";
  return SECTION_TITLES.find((entry) => pathname.startsWith(entry.prefix))?.label ?? APP_NAME;
}

export function AppHeader({ onOpenMenu }: { onOpenMenu?: () => void }) {
  const pathname = usePathname();
  const section = resolveSectionLabel(pathname);
  const onTrace = pathname.startsWith(ROUTES.TRACE);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-card-line bg-topbar-bg/95 px-4 backdrop-blur-xs md:px-8">
      <div className="flex min-w-0 items-center gap-2.5">
        {onOpenMenu ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={onOpenMenu}
            aria-label="Open navigation menu"
            className="md:hidden"
          >
            <Menu className="size-5" aria-hidden />
          </Button>
        ) : null}

        <Link href={ROUTES.DASHBOARD} className="flex items-center gap-2 md:hidden">
          <BrandMark className="size-6" />
          <span className="truncate text-body-sm font-semibold tracking-tight text-text-1">
            {APP_NAME}
          </span>
        </Link>

        <span className="hidden text-body-sm font-medium text-text-2 md:inline">
          {section}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {!onTrace ? (
          <Button variant="secondary" size="sm" asChild className="hidden sm:inline-flex">
            <Link href={ROUTES.TRACE}>
              <ScanSearch aria-hidden />
              Trace code
            </Link>
          </Button>
        ) : null}
        <ThemeToggle />
        <AccountMenu />
      </div>
    </header>
  );
}
