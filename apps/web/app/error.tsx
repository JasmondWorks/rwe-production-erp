"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";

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
 * `digest` is the only safe thing to show: in production Next replaces the
 * message with a hash so a stack trace never reaches the browser. Showing the
 * hash gives someone reporting the fault something to quote.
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
    // browser console rather than swallowing it entirely.
    console.error("Unhandled error rendering a route:", error);
  }, [error]);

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
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" size="sm" onClick={() => reset()}>
            Try again
          </Button>
          <Button asChild size="sm" variant="outline">
            {/*
              A full document load, not a client transition. The rule below
              assumes the router is healthy; inside an error boundary that is
              exactly what is in doubt, and a <Link> would re-enter the same
              broken client router instead of escaping it.
            */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">Back to dashboard</a>
          </Button>
        </div>
      </Card>
    </main>
  );
}
