import Link from "next/link";
import { Plus } from "lucide-react";

import { DeliveryList } from "@/features/deliveries/delivery-list";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { H1, Muted } from "@/shared/ui/typography";

export default function Deliveries({ canRecord }: { canRecord: boolean }) {
  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <H1 className="text-card-title">Deliveries</H1>
          <Muted>
            Each arrival carries one bag per component. Every bag gets a printed
            code that follows it for life.
          </Muted>
        </div>
        {canRecord ? (
          <Button size="sm" asChild>
            <Link href={`${ROUTES.DELIVERIES}/new`}>
              <Plus />
              Record delivery
            </Link>
          </Button>
        ) : null}
      </div>

      <DeliveryList />
    </section>
  );
}
