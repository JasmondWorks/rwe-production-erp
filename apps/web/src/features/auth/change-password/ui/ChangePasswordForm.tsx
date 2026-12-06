'use client';

import { Alert, Button, InputField } from '@/shared/ui';

import { useChangePasswordForm } from '../model/useChangePasswordForm';

export function ChangePasswordForm({ isForced = false }: { isForced?: boolean }) {
  const { form, onSubmit, isSubmitting } = useChangePasswordForm();
  const { register, formState } = form;

  return (
    <form
      onSubmit={form.handleSubmit(onSubmit, (errors) => {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('validation failed:', errors);
        }
      })}
      noValidate
      className="flex w-full flex-col gap-4"
    >
      {isForced ? (
        <Alert variant="warning" title="Choose a new password">
          Your account was set up with a temporary password. Pick your own before
          continuing.
        </Alert>
      ) : null}

      {formState.errors.root?.message ? (
        <Alert variant="error">{formState.errors.root.message}</Alert>
      ) : null}

      <InputField
        label="Current password"
        type="password"
        autoComplete="current-password"
        autoFocus
        required
        error={formState.errors.currentPassword?.message}
        {...register('currentPassword')}
      />

      <InputField
        label="New password"
        type="password"
        autoComplete="new-password"
        required
        hint="At least 10 characters, and different from your current one."
        error={formState.errors.newPassword?.message}
        {...register('newPassword')}
      />

      <Button type="submit" isLoading={isSubmitting} className="mt-2">
        {isSubmitting ? 'Saving…' : 'Change password'}
      </Button>
    </form>
  );
}
