"use client";

import { APP_NAME } from "@/shared/config";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { H6 } from "@/shared/ui/typography";

import { AccountMenu } from "./AccountMenu";

export function AppHeader() {
  return (
    <header className="flex h-14 items-center justify-between border-b border-card-line bg-topbar-bg px-4 md:px-6">
      <H6 className="text-body-sm font-semibold text-text-1">{APP_NAME}</H6>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        <AccountMenu />
      </div>
    </header>
  );
}
