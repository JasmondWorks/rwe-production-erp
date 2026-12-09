import Link from "next/link";

import { ROUTES } from "@/shared/config/routes";
import { H1, P } from "@/shared/ui/typography";

export const metadata = { title: "Not allowed" };

export default function UnauthorizedPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
      <H1 className="text-h3 md:text-h2">Not allowed</H1>
      <P className="max-w-sm">
        Your role does not have access to that page. Ask an administrator if you
        think this is wrong.
      </P>
      <Link href={ROUTES.DASHBOARD} className="text-body-sm font-medium text-accent underline">
        Back to dashboard
      </Link>
    </main>
  );
}
