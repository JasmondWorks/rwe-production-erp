'use client';

import { Button, Input, Toast } from '@/shared/ui';

import { useLoginForm } from '../model/useLoginForm';

export function LoginForm() {
  const { form, onSubmit, isSubmitting, errorMessage } = useLoginForm();
  const { register, formState } = form;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit)}
      noValidate
      className="flex w-full max-w-sm flex-col gap-4"
    >
      {errorMessage ? <Toast message={errorMessage} variant="error" /> : null}

      <Input
        label="Email"
        type="email"
        autoComplete="email"
        error={formState.errors.email?.message}
        {...register('email')}
      />

      <Input
        label="Password"
        type="password"
        autoComplete="current-password"
        error={formState.errors.password?.message}
        {...register('password')}
      />

      <Button type="submit" isLoading={isSubmitting}>
        Sign in
      </Button>
    </form>
  );
}
