import Link from "next/link";
import { FileQuestion } from "lucide-react";

import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { H1, P } from "@/shared/ui/typography";

export const metadata = { title: "Page not found" };

/**
 * The root 404, matching the shape of `unauthorized/page.tsx` so a wrong URL
 * and a forbidden one read as the same system rather than two.
 *
 * It also catches `notFound()` thrown deliberately — `/design` does this in
 * production — so that path gets a real page instead of the Next default.
 */
export default function NotFound() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="max-w-md items-center gap-4 p-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-card-line bg-card-fill text-text-2">
          <FileQuestion className="size-5" aria-hidden />
        </span>
        <div className="space-y-1.5">
          <H1 className="text-h3">Page not found</H1>
          <P>
            That address does not exist. It may have been renamed — the nav
            collapsed to six screens, and a few older paths now redirect.
          </P>
        </div>
        <Button asChild size="sm">
          <Link href={ROUTES.DASHBOARD}>Back to dashboard</Link>
        </Button>
      </Card>
    </main>
  );
}
