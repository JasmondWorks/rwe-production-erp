"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import { PageLoader } from "@/shared/ui/loader";

import { endSessionAction, getSessionAction } from "./session";
import type { Role, SessionUser } from "./types";

/**
 * One auth context, project-wide. Never a second.
 *
 * House deviation (CLAUDE.md): identity comes from `GET /auth/me` rather than a
 * decoded access token, because this backend's session cookie carries only
 * `sub` and a token version — role and mustChangePassword are read from the
 * database on every request by design (FR-AUTH-11), which is what makes a
 * deactivation take effect immediately.
 *
 * The read lives in shared/auth/session.ts so this layer stays
 * dependency-free; entities/user owns user MANAGEMENT, a separate concern.
 */

interface AuthContextValue {
  user: SessionUser | null;
  role: Role | null;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  isLoading: boolean;
  /** Seeds identity after login so the shell renders without a reload. */
  setUser: (user: SessionUser | null) => void;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  /**
   * Resolved on the server by the root layout. Seeding it here is what keeps
   * the server-first rule intact: without it this provider would render a
   * loader on the server and every page below it would be client-only.
   */
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: SessionUser | null;
}) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  // Already known from the server, so there is nothing to wait for.
  const [isLoading, setIsLoading] = useState(initialUser === null);

  useEffect(() => {
    // Seeded from the server — no bootstrap needed.
    if (initialUser !== null) return;

    // React 19 Strict Mode double-invokes effects; without this the second run
    // clobbers the first.
    const controller = new AbortController();

    void (async () => {
      const resolved = await getSessionAction();
      if (controller.signal.aborted) return;
      setUser(resolved);
      setIsLoading(false);
    })();

    return () => controller.abort();
  }, [initialUser]);

  const refresh = useCallback(async () => {
    const resolved = await getSessionAction();
    setUser(resolved);
  }, []);

  const logout = useCallback(async () => {
    await endSessionAction();
    setUser(null);
    // Correct here, unlike anywhere else: every cached entry belongs to the
    // departing session.
    queryClient.clear();
  }, [queryClient]);

  // An unauthenticated visitor must still see the login page, not a spinner.
  const isPublicShell = user === null && !isLoading;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user),
      mustChangePassword: user?.mustChangePassword ?? false,
      isLoading,
      setUser,
      refresh,
      logout,
    }),
    [user, isLoading, refresh, logout],
  );

  return (
    <AuthContext.Provider value={value}>
      {/*
        The gate applies only when identity must be resolved on the client — a
        signed-out visitor, or a session that began after first paint. When the
        server seeded a user there is nothing to wait for, so children render
        on the server as the architecture requires.
      */}
      {isLoading && !isPublicShell ? <PageLoader /> : children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
