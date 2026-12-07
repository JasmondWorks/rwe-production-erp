"use client";

import { LogOut } from "lucide-react";

import { Button } from "@/shared/ui/button";

import { useLogoutFlow } from "../model/useLogoutFlow";

export function LogoutButton() {
  const { signOut, isLoggingOut } = useLogoutFlow();

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => void signOut()}
      isLoading={isLoggingOut}
    >
      {isLoggingOut ? "Signing out…" : (
        <>
          <LogOut />
          Sign out
        </>
      )}
    </Button>
  );
}
