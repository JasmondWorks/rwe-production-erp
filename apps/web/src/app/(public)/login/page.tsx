import { Suspense } from 'react';

import { LoginForm } from '@/features/auth/login';
import { Spinner } from '@/shared/ui';

export const metadata = { title: 'Sign in' };

export default function LoginPage() {
  // LoginForm reads ?next= via useSearchParams, so it streams in after prerender.
  return (
    <Suspense fallback={<Spinner />}>
      <LoginForm />
    </Suspense>
  );
}
