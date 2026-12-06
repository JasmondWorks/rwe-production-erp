'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useCreateUser, type CreateUserResponse } from '@/entities/user';
import { ApiError, messageForCode } from '@/shared/api';

import { createUserSchema, type CreateUserFormInput } from '../schema';

export function useCreateUserForm() {
  const { createUser, isCreating } = useCreateUser();

  // Held in component state, not the query cache: the temporary password is
  // returned once and must not be refetchable or persisted (FR-AUTH-07).
  const [issued, setIssued] = useState<CreateUserResponse | null>(null);

  const form = useForm<CreateUserFormInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { name: '', email: '', role: 'STORE' },
  });

  const onSubmit = async (values: CreateUserFormInput) => {
    try {
      const result = await createUser(values);
      setIssued(result);
      form.reset();
    } catch (error) {
      if (!ApiError.isApiError(error)) {
        form.setError('root', { message: 'Something went wrong. Please try again.' });
        return;
      }

      for (const [path, message] of Object.entries(error.fieldErrors)) {
        if (path === 'name' || path === 'email' || path === 'role') {
          form.setError(path, { message });
        }
      }

      if (error.code === 'EMAIL_TAKEN') {
        form.setError('email', { message: messageForCode(error.code, error.message) });
        return;
      }

      form.setError('root', {
        message: messageForCode(error.code, 'Could not create the user.'),
      });
    }
  };

  return {
    form,
    onSubmit,
    isSubmitting: isCreating,
    issued,
    dismissIssued: () => setIssued(null),
  };
}
