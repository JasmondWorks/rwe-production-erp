import { StartRunForm } from "@/features/production/start-run";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui/page-header";

export default function StartRun() {
  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        backHref={ROUTES.PRODUCTION}
        backLabel="All runs"
        title="Start a production batch"
        description="Pick the product, then one batch per component. The run draws from exactly those batches."
      />

      <StartRunForm />
    </section>
  );
}
