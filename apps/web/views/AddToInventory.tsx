import { ReceiveShipmentForm } from "@/features/inventory/add-batch";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui/page-header";

/**
 * Add to inventory: one shipment, holding any number of component batches.
 *
 * This is the only way stock enters the system, and the code each batch gets
 * is what every later step refers to.
 */
export default function AddToInventory() {
  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <PageHeader
        backHref={ROUTES.INVENTORY}
        backLabel="Inventory"
        title="Add to inventory"
        description="Log everything that arrived in one shipment. Each component becomes a batch with its own printed code, which follows it into production."
      />

      <ReceiveShipmentForm />
    </section>
  );
}
