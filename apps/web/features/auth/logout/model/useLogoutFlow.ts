"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { useAuth } from "@/shared/auth/AuthProvider";
import { ROUTES } from "@/shared/config/routes";

export function useLogoutFlow() {
  const router = useRouter();
  const { logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const signOut = async () => {
    setIsLoggingOut(true);
    // The provider clears local state either way, so a failed call still signs
    // the user out locally rather than stranding them in a half-auth shell.
    await logout().catch(() => undefined);
    router.replace(ROUTES.LOGIN);
    router.refresh();
  };

  return { signOut, isLoggingOut };
}
