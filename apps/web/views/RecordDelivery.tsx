import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { RecordDeliveryForm } from "@/features/deliveries/record-delivery";
import { ROUTES } from "@/shared/config/routes";
import { H1, Muted } from "@/shared/ui/typography";

export default function RecordDelivery() {
  return (
    <section className="flex max-w-4xl flex-col gap-6">
      <div>
        <Link
          href={ROUTES.DELIVERIES}
          className="inline-flex items-center gap-1 text-caption text-text-2 hover:text-text-1"
        >
          <ChevronLeft className="size-3.5" />
          All deliveries
        </Link>
        <H1 className="mt-2 text-card-title">Record a delivery</H1>
        <Muted>
          Enter the arrival, then one row per physical bag. Labels are generated
          on save.
        </Muted>
      </div>

      <RecordDeliveryForm />
    </section>
  );
}
