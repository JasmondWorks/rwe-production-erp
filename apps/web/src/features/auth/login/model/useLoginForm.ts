'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useLogin } from '@/entities/user';
import { ApiError, messageForCode } from '@/shared/api';
import { ROUTES } from '@/shared/config/routes';
import { toSafeRedirect } from '@/shared/utils/safeRedirect';

import { loginSchema, type LoginFormInput } from '../schema';

export function useLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login, isLoggingIn } = useLogin();

  const form = useForm<LoginFormInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormInput) => {
    try {
      const user = await login(values);

      // A seeded or reset account must change its password before anything else.
      if (user.mustChangePassword) {
        router.replace(ROUTES.CHANGE_PASSWORD);
        return;
      }

      router.replace(toSafeRedirect(searchParams.get('next'), ROUTES.DASHBOARD));
      router.refresh();
    } catch (error) {
      if (!ApiError.isApiError(error)) {
        form.setError('root', { message: 'Something went wrong. Please try again.' });
        return;
      }

      // Map the API's field-level details onto the matching inputs.
      for (const [path, message] of Object.entries(error.fieldErrors)) {
        if (path === 'email' || path === 'password') {
          form.setError(path, { message });
        }
      }

      form.setError('root', {
        message: messageForCode(error.code, 'Could not sign you in.'),
      });
    }
  };

  return { form, onSubmit, isSubmitting: isLoggingIn };
}
