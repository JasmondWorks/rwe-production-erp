import Link from "next/link";
import { Plus } from "lucide-react";

import { RunList } from "@/features/production/run-list";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { H1, Muted } from "@/shared/ui/typography";

export default function Production({ canStart }: { canStart: boolean }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="text-h3 md:text-h2">Production</H1>
          <Muted>
            A run draws from specific component batches. Output is logged in
            blocks, each getting one ID shared by all its units.
          </Muted>
        </div>
        {canStart ? (
          <Button size="sm" asChild>
            <Link href={`${ROUTES.PRODUCTION}/new`}>
              <Plus />
              Start production batch
            </Link>
          </Button>
        ) : null}
      </div>

      <RunList />
    </section>
  );
}
