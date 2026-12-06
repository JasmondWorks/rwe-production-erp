'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { userApi, useUserStore, type AuthSession } from '@/entities/user';
import { ROUTES } from '@/shared/config/routes';
import { tokenManager } from '@/shared/api/tokenManager';
import { toSafeRedirect } from '@/shared/utils/safeRedirect';

import { loginSchema, type LoginFormInput } from '../schema';
import type { LoginDto } from '../types';

export function useLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const setUser = useUserStore((state) => state.setUser);

  const form = useForm<LoginFormInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const mutation = useMutation<AuthSession, unknown, LoginDto>({
    mutationFn: (payload) => userApi.login(payload),
    onSuccess: (session) => {
      tokenManager.set(session.accessToken);
      setUser(session.user);
      router.replace(toSafeRedirect(searchParams.get('next'), ROUTES.DASHBOARD));
    },
  });

  const onSubmit = (values: LoginFormInput) => mutation.mutate(values);

  const errorMessage = mutation.isError
    ? isAxiosError(mutation.error)
      ? (mutation.error.response?.data?.message ?? 'Unable to sign in')
      : 'Unable to sign in'
    : null;

  return { form, onSubmit, isSubmitting: mutation.isPending, errorMessage };
}
