'use client';

import { Alert, Button, InputField, SelectField } from '@/shared/ui';
import { ROLE_LABELS } from '@/shared/config/roles';

import { useCreateUserForm } from '../model/useCreateUserForm';
import { TemporaryPasswordNotice } from './TemporaryPasswordNotice';

const ROLE_OPTIONS = (['ADMIN', 'STORE', 'PRODUCTION'] as const).map((role) => ({
  value: role,
  label: ROLE_LABELS[role],
}));

export function CreateUserForm() {
  const { form, onSubmit, isSubmitting, issued, dismissIssued } = useCreateUserForm();
  const { register, formState } = form;

  return (
    <div className="flex flex-col gap-4">
      {issued ? (
        <TemporaryPasswordNotice
          name={issued.user.name}
          temporaryPassword={issued.temporaryPassword}
          onDismiss={dismissIssued}
        />
      ) : null}

      <form
        onSubmit={form.handleSubmit(onSubmit, (errors) => {
          if (process.env.NODE_ENV !== 'production') {
            console.warn('validation failed:', errors);
          }
        })}
        noValidate
        className="flex flex-col gap-4"
      >
        {formState.errors.root?.message ? (
          <Alert variant="error">{formState.errors.root.message}</Alert>
        ) : null}

        <InputField
          label="Full name"
          required
          error={formState.errors.name?.message}
          {...register('name')}
        />

        <InputField
          label="Email"
          type="email"
          required
          error={formState.errors.email?.message}
          {...register('email')}
        />

        <SelectField
          label="Role"
          required
          options={ROLE_OPTIONS}
          error={formState.errors.role?.message}
          {...register('role')}
        />

        <Button type="submit" isLoading={isSubmitting} className="self-start">
          {isSubmitting ? 'Creating…' : 'Create user'}
        </Button>
      </form>
    </div>
  );
}
