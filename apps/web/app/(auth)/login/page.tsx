import { Suspense } from "react";

import { LoginForm } from "@/features/auth/login";
import { Loader } from "@/shared/ui/loader";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  // LoginForm reads ?next= via useSearchParams, which needs a Suspense
  // boundary or next build fails on prerender.
  return (
    <Suspense fallback={<Loader />}>
      <LoginForm />
    </Suspense>
  );
}
