import { ROLE_LABELS, type Role } from "@/shared/config/roles";
import { Card, CardHeader } from "@/shared/ui/card";
import { H1, H6, Muted, P } from "@/shared/ui/typography";

const CARDS = [
  "Low stock",
  "Draft batches",
  "Recent receipts",
  "Recent shipments",
] as const;

/**
 * A whole screen, so page.tsx stays a one-liner. Composes only — no API calls
 * of its own.
 */
export default function Dashboard({ name, role }: { name: string; role: Role }) {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <H1 className="text-card-title">Welcome back, {name.split(" ")[0]}</H1>
        <Muted>Signed in as {ROLE_LABELS[role]}.</Muted>
      </div>

      {/* M4 fills these with the real cards (FFR-16). */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDS.map((title) => (
          <Card key={title}>
            <CardHeader>
              <H6>{title}</H6>
              <P>Arrives with M2–M4.</P>
            </CardHeader>
          </Card>
        ))}
      </div>
    </section>
  );
}
