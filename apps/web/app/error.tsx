"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";

import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { H1, Muted, P } from "@/shared/ui/typography";

/**
 * The route-segment error boundary: what renders when a page or anything it
 * renders throws. Next requires it to be a Client Component — it has to attach
 * a boundary and hand back a `reset` the user can call.
 *
 * `reset` re-renders the segment rather than reloading the page, so a failure
 * caused by one bad fetch recovers without losing the rest of the app. The
 * route's own data is refetched; client state outside this segment survives.
 *
 * Sibling of `app/unauthorized/page.tsx` by design: the two are the same kind
 * of screen, so they look the same. This one cannot export `metadata` — a
 * Client Component may not.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // The browser console is the only sink wired up today. A real reporter
    // (Sentry et al) belongs here, keyed on `digest` so it joins up with the
    // server-side log for the same failure.
    console.error("Route error boundary caught:", error);
  }, [error]);

  /**
   * Next replaces a SERVER error's message with a generic string in production
   * and gives it a `digest` instead, so showing the message there would be
   * neither useful nor safe. A CLIENT error keeps its real message, which is
   * exactly the thing that should not reach a user's screen — so the message is
   * development-only in both cases, and the digest is what production shows.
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
            This screen failed to load. Trying again often clears it; if it keeps
            happening, send the reference below to an administrator.
          </P>
        </div>

        {isDev && error.message ? (
          <pre className="max-h-40 w-full overflow-auto rounded-md border border-card-line bg-card-fill px-3 py-2 text-left text-caption text-text-2">
            {error.message}
          </pre>
        ) : null}

        {error.digest ? (
          <Muted className="font-mono text-caption">Reference: {error.digest}</Muted>
        ) : null}

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" onClick={reset}>
            <RotateCcw />
            Try again
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={ROUTES.DASHBOARD}>Back to dashboard</Link>
          </Button>
        </div>
      </Card>
    </main>
  );
}
