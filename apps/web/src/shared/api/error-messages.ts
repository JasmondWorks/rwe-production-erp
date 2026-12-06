import { API_ERROR_CODES } from './api-error';

/** One place mapping API codes to user-facing copy. */
const MESSAGES: Record<string, string> = {
  [API_ERROR_CODES.INVALID_CREDENTIALS]: 'Email or password is incorrect.',
  [API_ERROR_CODES.INVALID_CURRENT_PASSWORD]: 'That is not your current password.',
  [API_ERROR_CODES.ACCOUNT_DISABLED]:
    'This account has been deactivated. Ask an administrator to restore it.',
  [API_ERROR_CODES.PASSWORD_CHANGE_REQUIRED]:
    'You need to change your password before continuing.',
  [API_ERROR_CODES.FORBIDDEN]: 'You do not have access to that.',
  [API_ERROR_CODES.NOT_FOUND]: 'We could not find that.',
  [API_ERROR_CODES.EMAIL_TAKEN]: 'That email is already registered.',
  [API_ERROR_CODES.LAST_ADMIN]:
    'The last active administrator cannot be deactivated or demoted.',
  [API_ERROR_CODES.CANNOT_DEACTIVATE_SELF]: 'You cannot deactivate your own account.',
  [API_ERROR_CODES.TOO_MANY_REQUESTS]: 'Too many attempts. Try again in a few minutes.',
  [API_ERROR_CODES.VALIDATION_ERROR]: 'Please check the highlighted fields.',
  [API_ERROR_CODES.INTERNAL_ERROR]: 'Something went wrong. Please try again.',
};

export function messageForCode(code: string, fallback: string): string {
  return MESSAGES[code] ?? fallback;
}
