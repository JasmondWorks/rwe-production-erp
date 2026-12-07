"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";

import { endSessionAction, getSessionAction } from "./session";
import type { Role, SessionUser } from "./types";

/**
 * One auth context, project-wide. Never a second.
 *
 * Three deviations from jasmond-auth, all documented in CLAUDE.md:
 *
 * 1. Identity comes from `GET /auth/me`, not a decoded access token — this
 *    backend's session cookie carries only `sub` and a token version. Role and
 *    mustChangePassword are read from the database every request by design
 *    (FR-AUTH-11), which is what makes a deactivation take effect immediately.
 *
 * 2. The read lives in `shared/auth/session.ts` so this layer stays
 *    dependency-free; `entities/user` owns user MANAGEMENT, a separate concern.
 *
 * 3. **There is no loading gate and no client-side bootstrap.** The reference
 *    project resolves identity on the client via `/api/session`, so it must
 *    render a PageLoader until that settles. Here the root layout resolves the
 *    session on the SERVER and passes it in, so identity is already known at
 *    first paint — for a signed-in user and for a guest alike. Gating on a
 *    client bootstrap made the server render a spinner and turned every page,
 *    including `/login`, into a client-only blank.
 */

interface AuthContextValue {
  user: SessionUser | null;
  role: Role | null;
  isAuthenticated: boolean;
  mustChangePassword: boolean;
  /** Seeds identity after login so the shell renders without a reload. */
  setUser: (user: SessionUser | null) => void;
  /** Re-reads the session — needed after a password change releases the gate. */
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  children,
  /** Resolved on the server by the root layout. */
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: SessionUser | null;
}) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<SessionUser | null>(initialUser);

  const refresh = useCallback(async () => {
    setUser(await getSessionAction());
  }, []);

  const logout = useCallback(async () => {
    await endSessionAction();
    setUser(null);
    // Correct here, unlike anywhere else: every cached entry belongs to the
    // departing session.
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      isAuthenticated: Boolean(user),
      mustChangePassword: user?.mustChangePassword ?? false,
      setUser,
      refresh,
      logout,
    }),
    [user, refresh, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
