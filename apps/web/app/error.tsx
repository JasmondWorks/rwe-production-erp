"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { H1, Muted, P } from "@/shared/ui/typography";

/**
 * The root error boundary: what a viewer sees when a Server or Client
 * Component throws rather than returning an error state of its own.
 *
 * Must be a Client Component and must accept `reset` — that is the App Router
 * contract. `reset()` re-renders the segment, which is enough for a transient
 * failure and harmless for a permanent one.
 *
 * Sibling of `app/unauthorized/page.tsx` by design: the same kind of screen, so
 * the same Card, icon badge and type scale. It cannot export `metadata` — a
 * Client Component may not.
 */
export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Nothing is wired to a reporting service yet, so at least leave it in the
    // browser console rather than swallowing it entirely. A real reporter
    // belongs here, keyed on `digest` so it joins the server-side log.
    console.error("Unhandled error rendering a route:", error);
  }, [error]);

  /**
   * In production Next replaces a SERVER error's message with a generic string
   * and gives it a `digest` instead, so the message is useless there. A CLIENT
   * error keeps its real message, which is exactly what should not reach a
   * user's screen. Development-only in both cases; the digest is what
   * production shows, so someone reporting the fault has something to quote.
   */
  const isDev = process.env.NODE_ENV !== "production";

  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="max-w-md items-center gap-4 p-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-coral-border bg-coral-soft text-coral-text">
          <TriangleAlert className="size-5" aria-hidden />
        </span>
        <div className="space-y-1.5">
          <H1 className="text-h3">Something went wrong</H1>
          <P>
            This screen failed to load. Nothing you were looking at was changed
            — inventory and production records are written only on save.
          </P>
          {error.digest ? (
            <Muted className="font-mono text-caption">
              Reference: {error.digest}
            </Muted>
          ) : null}
        </div>

        {isDev && error.message ? (
          <pre className="max-h-40 w-full overflow-auto rounded-md border border-card-line bg-card-fill px-3 py-2 text-left text-caption text-text-2">
            {error.message}
          </pre>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" onClick={() => reset()}>
            Try again
          </Button>
          <Button asChild size="sm" variant="outline">
            {/*
              A full document load, not a client transition. next/link assumes
              the router is healthy; inside an error boundary that is exactly
              what is in doubt, and a <Link> would re-enter the same broken
              client router instead of escaping it.
            */}
            <a href={ROUTES.DASHBOARD}>Back to dashboard</a>
          </Button>
        </div>
      </Card>
    </main>
  );
}
