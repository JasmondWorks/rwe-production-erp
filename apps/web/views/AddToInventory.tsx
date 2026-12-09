import { AddBatchForm } from "@/features/inventory/add-batch";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui/page-header";

/**
 * Add to inventory — one bag, one printed code.
 *
 * Components are tracked in bags, not units, so this is the only way stock
 * enters the system and the code it mints is what every later step refers to.
 */
export default function AddToInventory() {
  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        backHref={ROUTES.INVENTORY}
        backLabel="Inventory"
        title="Add to inventory"
        description="One bag, carton or reel at a time. Saving mints the code that goes on the label and follows it into production."
      />

      <AddBatchForm />
    </section>
  );
}
