import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { AddBatchForm } from "@/features/inventory/add-batch";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { H1, Muted } from "@/shared/ui/typography";

/**
 * Add to inventory — one bag, one printed code.
 *
 * Components are tracked in bags, not units, so this is the only way stock
 * enters the system and the code it mints is what every later step refers to.
 */
export default function AddToInventory() {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link href={ROUTES.INVENTORY}>
            <ArrowLeft />
            Inventory
          </Link>
        </Button>
        <div>
          <H1 className="text-h3 md:text-h2">Add to inventory</H1>
          <Muted>
            One bag, carton or reel at a time. Saving mints the code that goes
            on the label and follows it into production.
          </Muted>
        </div>
      </div>

      <AddBatchForm />
    </section>
  );
}
