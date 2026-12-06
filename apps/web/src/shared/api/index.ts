export { api } from './client';
// serverApi is deliberately absent: import it from './server-client' in a
// Server Component, so this barrel stays safe for client code.
export { ApiError, API_ERROR_CODES } from './api-error';
export { messageForCode } from './error-messages';
export { validate } from './validate';
export type {
  ApiEnvelope,
  ApiErrorBody,
  ApiErrorDetail,
  PageMeta,
  Paged,
} from './types';
