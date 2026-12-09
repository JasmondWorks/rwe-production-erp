"use client";

import { useState, type ReactNode } from "react";

import type { Role } from "@/shared/config/roles";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";

/**
 * Coordinates the desktop rail, the mobile slide-in navigation drawer, and the
 * top utility bar while keeping the enclosing (in-app) layout a Server Component.
 */
export function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-full flex-1 flex-col md:flex-row">
      <AppSidebar
        role={role}
        mobileOpen={mobileOpen}
        onMobileOpenChange={setMobileOpen}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <AppHeader onOpenMenu={() => setMobileOpen(true)} />
        <main className="flex-1 px-4 py-5 md:px-8 md:py-7">
          <div className="mx-auto w-full max-w-[1320px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
