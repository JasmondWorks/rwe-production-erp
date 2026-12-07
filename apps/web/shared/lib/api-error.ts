import type { ApiErrorDetail } from "@/shared/api/types";

/**
 * The normalised error shape everything above apiClient relies on. One shape,
 * so call sites branch on `code` rather than inspecting transport internals.
 */
export class ApiError extends Error {
  readonly isBackendError: boolean;
  readonly isNetworkError: boolean;
  readonly code: string;
  readonly status: number;
  readonly details: ApiErrorDetail[];
  readonly requestId?: string;
  readonly responseData?: unknown;

  constructor(init: {
    message: string;
    code?: string;
    status?: number;
    details?: ApiErrorDetail[];
    requestId?: string;
    responseData?: unknown;
    isNetworkError?: boolean;
  }) {
    super(init.message);
    this.name = "ApiError";
    this.code = init.code ?? "INTERNAL_ERROR";
    this.status = init.status ?? 0;
    this.details = init.details ?? [];
    this.requestId = init.requestId;
    this.responseData = init.responseData;
    this.isNetworkError = init.isNetworkError ?? false;
    this.isBackendError = !this.isNetworkError && this.status > 0;
  }

  /** Field-level errors keyed by form path, ready for RHF's setError. */
  get fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const detail of this.details) {
      if (detail.path) out[detail.path] ??= detail.message;
    }
    return out;
  }

  static is(value: unknown): value is ApiError {
    return value instanceof ApiError;
  }
}

/** API error codes the UI branches on. */
export const API_ERROR_CODES = {
  VALIDATION_ERROR: "VALIDATION_ERROR",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  SESSION_REVOKED: "SESSION_REVOKED",
  INVALID_CREDENTIALS: "INVALID_CREDENTIALS",
  INVALID_CURRENT_PASSWORD: "INVALID_CURRENT_PASSWORD",
  ACCOUNT_DISABLED: "ACCOUNT_DISABLED",
  PASSWORD_CHANGE_REQUIRED: "PASSWORD_CHANGE_REQUIRED",
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  EMAIL_TAKEN: "EMAIL_TAKEN",
  LAST_ADMIN: "LAST_ADMIN",
  CANNOT_DEACTIVATE_SELF: "CANNOT_DEACTIVATE_SELF",
  TOO_MANY_REQUESTS: "TOO_MANY_REQUESTS",
  CONCURRENT_UPDATE: "CONCURRENT_UPDATE",
  INSUFFICIENT_STOCK: "INSUFFICIENT_STOCK",
  NETWORK_ERROR: "NETWORK_ERROR",
  INTERNAL_ERROR: "INTERNAL_ERROR",
} as const;

const MESSAGES: Record<string, string> = {
  [API_ERROR_CODES.INVALID_CREDENTIALS]: "Email or password is incorrect.",
  [API_ERROR_CODES.INVALID_CURRENT_PASSWORD]: "That is not your current password.",
  [API_ERROR_CODES.ACCOUNT_DISABLED]:
    "This account has been deactivated. Ask an administrator to restore it.",
  [API_ERROR_CODES.PASSWORD_CHANGE_REQUIRED]:
    "You need to change your password before continuing.",
  [API_ERROR_CODES.SESSION_REVOKED]: "Your session has ended. Please sign in again.",
  [API_ERROR_CODES.FORBIDDEN]: "You do not have access to that.",
  [API_ERROR_CODES.NOT_FOUND]: "We could not find that.",
  [API_ERROR_CODES.EMAIL_TAKEN]: "That email is already registered.",
  [API_ERROR_CODES.LAST_ADMIN]:
    "The last active administrator cannot be deactivated or demoted.",
  [API_ERROR_CODES.CANNOT_DEACTIVATE_SELF]: "You cannot deactivate your own account.",
  [API_ERROR_CODES.TOO_MANY_REQUESTS]: "Too many attempts. Try again in a few minutes.",
  [API_ERROR_CODES.CONCURRENT_UPDATE]: "Another change landed first. Please try again.",
  [API_ERROR_CODES.VALIDATION_ERROR]: "Please check the highlighted fields.",
  [API_ERROR_CODES.NETWORK_ERROR]:
    "No connection to the server. Check your network and try again.",
  [API_ERROR_CODES.INTERNAL_ERROR]: "Something went wrong. Please try again.",
};

export function messageForCode(code: string, fallback: string): string {
  return MESSAGES[code] ?? fallback;
}
