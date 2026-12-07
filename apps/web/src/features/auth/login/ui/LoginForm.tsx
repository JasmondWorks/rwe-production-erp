'use client';

import { Alert, AlertDescription, Button, InputField } from '@/shared/ui';

import { useLoginForm } from '../model/useLoginForm';

export function LoginForm() {
  const { form, onSubmit, isSubmitting } = useLoginForm();
  const { register, formState } = form;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit, (errors) => {
        // A required field with no visible error slot otherwise just looks
        // like a dead button.
        if (process.env.NODE_ENV !== 'production') {
          console.warn('validation failed:', errors);
        }
      })}
      noValidate
      className="flex w-full flex-col gap-4"
    >
      {formState.errors.root?.message ? (
        <Alert variant="destructive">
          <AlertDescription>{formState.errors.root.message}</AlertDescription>
        </Alert>
      ) : null}

      <InputField
        label="Email"
        type="email"
        autoComplete="email"
        autoFocus
        required
        error={formState.errors.email?.message}
        {...register('email')}
      />

      <InputField
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        error={formState.errors.password?.message}
        {...register('password')}
      />

      <Button type="submit" isLoading={isSubmitting} className="mt-2">
        {isSubmitting ? 'Signing in…' : 'Sign in'}
      </Button>
    </form>
  );
}
