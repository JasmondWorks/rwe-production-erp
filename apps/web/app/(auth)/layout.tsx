import type { ReactNode } from "react";

import { APP_NAME } from "@/shared/config";
import { BrandMark } from "@/shared/ui/brand-mark";
import { ThemeToggle } from "@/shared/ui/ThemeToggle";
import { H1, H2, Muted, P } from "@/shared/ui/typography";

const CHAIN_STEPS = [
  { code: "CB-2026-0047", label: "Component bag receipt" },
  { code: "PB-2026-0012-A", label: "Assembly sub-batch" },
  { code: "ST-2540", label: "Distributor shipment" },
] as const;

/** Unauthenticated chrome — split architectural bench layout. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-full flex-1 lg:grid-cols-[1.08fr_1fr]">
      <section
        aria-hidden
        className="relative hidden flex-col justify-between overflow-hidden border-r border-sidebar-border bg-sidebar-bg p-10 text-sidebar-fg lg:flex"
        style={{
          backgroundImage:
            "radial-gradient(var(--sidebar-border) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      >
        <div className="flex items-center gap-3">
          <BrandMark className="size-8" />
          <div>
            <span className="block text-body font-semibold tracking-tight text-sidebar-fg">
              {APP_NAME}
            </span>
            <span className="block text-caption text-sidebar-muted">
              Manufacturing &amp; traceability
            </span>
          </div>
        </div>

        <div className="my-auto max-w-md space-y-6">
          <div className="space-y-3">
            <H1 className="text-display leading-tight text-sidebar-fg">
              Trace every board back to the reel.
            </H1>
            <P className="text-body text-sidebar-muted">
              Bag-level component intake, verified production draw-down, and
              instant recall across every shipped assembly.
            </P>
          </div>

          <div className="rounded-xl border border-sidebar-border bg-sidebar-active/50 p-5">
            <p className="mb-3 text-[12px] font-medium text-sidebar-muted">
              Recorded chain of custody
            </p>
            <ol className="flex flex-col gap-3">
              {CHAIN_STEPS.map((step, index) => (
                <li key={step.code} className="flex items-center gap-3">
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-accent-tint font-mono text-[11px] font-semibold text-accent">
                    {index + 1}
                  </span>
                  <span className="inline-flex rounded-md bg-sidebar-bg px-2.5 py-0.5 font-mono text-caption font-medium text-sidebar-fg">
                    {step.code}
                  </span>
                  <span className="text-body-sm text-sidebar-muted">{step.label}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>

        <Muted className="text-caption text-sidebar-muted">
          Invite-only operations workspace
        </Muted>
      </section>

      <section className="flex flex-col justify-between px-4 py-6 sm:px-10 sm:py-8">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BrandMark />
            <span className="text-body-sm font-semibold text-text-1">{APP_NAME}</span>
          </div>
          <ThemeToggle />
        </div>

        <div className="mx-auto my-auto w-full max-w-[400px] py-8">
          <div className="mb-6 space-y-1">
            <H2 className="text-h3 text-text-1">Sign in</H2>
            <Muted className="text-body-sm text-text-2">
              Enter your operator credentials to open {APP_NAME}.
            </Muted>
          </div>
          <div className="rounded-xl border border-card-line bg-surface p-6 sm:p-7">
            {children}
          </div>
        </div>

        <div className="h-4" aria-hidden />
      </section>
    </main>
  );
}
