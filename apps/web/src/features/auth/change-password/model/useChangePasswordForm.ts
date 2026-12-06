'use client';

import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import { useChangePassword } from '@/entities/user';
import { ApiError, messageForCode } from '@/shared/api';
import { ROUTES } from '@/shared/config/routes';

import { changePasswordSchema, type ChangePasswordFormInput } from '../schema';

export function useChangePasswordForm() {
  const router = useRouter();
  const { changePassword, isChanging } = useChangePassword();

  const form = useForm<ChangePasswordFormInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  const onSubmit = async (values: ChangePasswordFormInput) => {
    try {
      await changePassword(values);
      router.replace(ROUTES.DASHBOARD);
      router.refresh();
    } catch (error) {
      if (!ApiError.isApiError(error)) {
        form.setError('root', { message: 'Something went wrong. Please try again.' });
        return;
      }

      for (const [path, message] of Object.entries(error.fieldErrors)) {
        if (path === 'currentPassword' || path === 'newPassword') {
          form.setError(path, { message });
        }
      }

      if (error.code === 'INVALID_CURRENT_PASSWORD') {
        form.setError('currentPassword', {
          message: messageForCode(error.code, error.message),
        });
        return;
      }

      form.setError('root', {
        message: messageForCode(error.code, 'Could not change your password.'),
      });
    }
  };

  return { form, onSubmit, isSubmitting: isChanging };
}
