import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { StartRunForm } from "@/features/production/start-run";
import { ROUTES } from "@/shared/config/routes";
import { H1, Muted } from "@/shared/ui/typography";

export default function StartRun() {
  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <div>
        <Link
          href={ROUTES.PRODUCTION}
          className="inline-flex items-center gap-1 text-caption text-text-2 hover:text-text-1"
        >
          <ChevronLeft className="size-3.5" />
          All runs
        </Link>
        <H1 className="mt-2 text-h3 md:text-h2">Start a production batch</H1>
        <Muted>
          Pick the product, then one batch per component. The run draws from
          exactly those bags.
        </Muted>
      </div>

      <StartRunForm />
    </section>
  );
}
