"use client";

import { LogoutButton } from "@/features/auth/logout";
import { RoleBadge, UserAvatar } from "@/entities/user";
import { useAuth } from "@/shared/auth/AuthProvider";
import { APP_NAME } from "@/shared/config";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { H6 } from "@/shared/ui/typography";

export function AppHeader() {
  const { user } = useAuth();

  return (
    <header className="flex h-14 items-center justify-between border-b border-card-line bg-topbar-bg px-4 md:px-6">
      <H6 className="text-body-sm font-semibold text-text-1">{APP_NAME}</H6>

      <div className="flex items-center gap-3">
        {user ? (
          <>
            <RoleBadge role={user.role} className="hidden sm:inline-flex" />
            <UserAvatar name={user.name} size={28} />
            <span className="hidden text-body-sm text-text-2 sm:inline">{user.name}</span>
          </>
        ) : null}
        <ThemeToggle />
        <LogoutButton />
      </div>
    </header>
  );
}
