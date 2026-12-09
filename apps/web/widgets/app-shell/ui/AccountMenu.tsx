"use client";

import Link from "next/link";
import { ChevronDown, KeyRound, LogOut, Users } from "lucide-react";

import { useLogoutFlow } from "@/features/auth/logout";
import { RoleBadge, UserAvatar } from "@/entities/user";
import { useAuth } from "@/shared/auth/AuthProvider";
import { roleCanAccess } from "@/shared/config/roles";
import { ROUTES } from "@/shared/config/routes";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { Muted } from "@/shared/ui/typography";

/**
 * Account-level things, gathered behind the avatar.
 *
 * User management lives here rather than in the sidebar: it is administration
 * of WHO uses the system, not one of the flows the system is for, and it
 * would otherwise take a sixth of the primary nav from the people who cannot
 * even open it.
 */
export function AccountMenu() {
  const { user } = useAuth();
  const { signOut, isLoggingOut } = useLogoutFlow();

  if (!user) return null;

  const canManageUsers = roleCanAccess(user.role, ROUTES.USERS);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 text-body-sm text-text-2 transition-colors hover:bg-card-hover hover:text-text-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        aria-label="Account menu"
      >
        <UserAvatar name={user.name} size={28} />
        <span className="hidden sm:inline">{user.name}</span>
        <ChevronDown className="size-3.5 text-text-3" aria-hidden />
      </DropdownMenuTrigger>

      <DropdownMenuContent>
        <DropdownMenuLabel>
          <span className="block text-body-sm text-text-1">{user.name}</span>
          <Muted className="block truncate">{user.email}</Muted>
          <RoleBadge role={user.role} className="mt-1.5" />
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {canManageUsers ? (
          <DropdownMenuItem asChild>
            <Link href={ROUTES.USERS}>
              <Users />
              Manage users
            </Link>
          </DropdownMenuItem>
        ) : null}

        <DropdownMenuItem asChild>
          <Link href={ROUTES.CHANGE_PASSWORD}>
            <KeyRound />
            Change password
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          disabled={isLoggingOut}
          // Radix closes on select; signing out navigates anyway.
          onSelect={() => void signOut()}
        >
          <LogOut />
          {isLoggingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
