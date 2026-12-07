"use client";

import { useState, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import { AuthProvider } from "@/shared/auth/AuthProvider";
import type { SessionUser } from "@/shared/auth/types";
import { ThemeProvider } from "@/shared/theme/ThemeProvider";
import { Toaster } from "@/shared/ui/toast";

/**
 * Theme → Query → Auth, in that nesting order: auth hooks use React Query.
 */
export function Providers({
  children,
  initialUser,
}: {
  children: ReactNode;
  initialUser: SessionUser | null;
}) {
  // Created in state so the client is never shared across server requests.
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // retry: false is deliberate — a 401/403/404 is an answer, and
          // retrying multiplies latency on a genuine failure.
          queries: { staleTime: 60_000, retry: false, throwOnError: false },
          mutations: { throwOnError: false },
        },
      }),
  );

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider initialUser={initialUser}>
          {children}
          <Toaster />
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
