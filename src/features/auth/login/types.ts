import type { LoginFormInput } from './schema';

/** Payload actually sent to the server for this flow. */
export type LoginDto = LoginFormInput;

export interface LoginFlowState {
  errorMessage: string | null;
}
