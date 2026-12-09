import Link from "next/link";
import { Plus } from "lucide-react";

import { RunList } from "@/features/production/run-list";
import { ProductionSimulator } from "@/features/production/simulate";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";

export default function Production({ canStart }: { canStart: boolean }) {
  return (
    <section className="flex flex-col gap-6">
      <PageHeader
        title="Production"
        description="A run draws from specific component batches. Output is logged in blocks, each getting one ID shared by all its units."
        actions={
          canStart ? (
            <Button size="sm" asChild>
              <Link href={`${ROUTES.PRODUCTION}/new`}>
                <Plus />
                Start production batch
              </Link>
            </Button>
          ) : null
        }
      />

      <ProductionSimulator />

      <RunList />
    </section>
  );
}
