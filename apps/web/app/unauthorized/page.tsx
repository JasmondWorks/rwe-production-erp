import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui/button";
import { Card } from "@/shared/ui/card";
import { H1, P } from "@/shared/ui/typography";

export const metadata = { title: "Not allowed" };

export default function UnauthorizedPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <Card className="max-w-md items-center gap-4 p-8 text-center">
        <span className="flex size-11 items-center justify-center rounded-xl border border-coral-border bg-coral-soft text-coral-text">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <div className="space-y-1.5">
          <H1 className="text-h3">Access restricted</H1>
          <P>
            Your role does not have access to that page. Ask an administrator if
            you think this is wrong.
          </P>
        </div>
        <Button asChild size="sm">
          <Link href={ROUTES.DASHBOARD}>Back to dashboard</Link>
        </Button>
      </Card>
    </main>
  );
}
