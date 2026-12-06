import { Suspense } from 'react';

import { LoginForm } from '@/features/auth/login';
import { FullPageSpinner } from '@/shared/ui';

export default function LoginPage() {
  // LoginForm reads `?next=` via useSearchParams, so it streams in after prerender.
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <LoginForm />
    </Suspense>
  );
}
