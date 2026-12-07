export interface ErrorDetail {
  in?: string;
  path?: string;
  message: string;
}

/** Operational error — expected, mapped to a clean HTTP response. */
export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: ErrorDetail[];

  constructor(code: string, status: number, message: string, details?: ErrorDetail[]) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.status = status;
    this.details = details;
    Error.captureStackTrace?.(this, new.target);
  }
}

export class ValidationError extends AppError {
  constructor(details: ErrorDetail[], message = 'Request validation failed') {
    super('VALIDATION_ERROR', 400, message, details);
  }
}

export class UnauthenticatedError extends AppError {
  constructor(code = 'UNAUTHENTICATED', message = 'Authentication required') {
    super(code, 401, message);
  }
}

export class ForbiddenError extends AppError {
  constructor(code = 'FORBIDDEN', message = 'You do not have access to this resource') {
    super(code, 403, message);
  }
}

export class NotFoundError extends AppError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found') {
    super(code, 404, message);
  }
}

export class ConflictError extends AppError {
  /**
   * `details` carries the context a screen needs to act on the conflict — the
   * per-component shortage list behind INSUFFICIENT_BATCH_STOCK is the reason
   * it exists, since the operator has to see which batch fell short by how
   * much, not just that something did.
   */
  constructor(
    code: string,
    message = 'The request conflicts with the current state',
    details?: ErrorDetail[],
  ) {
    super(code, 409, message, details);
  }
}

export class UnsupportedMediaTypeError extends AppError {
  constructor() {
    super('UNSUPPORTED_MEDIA_TYPE', 415, 'Content-Type must be application/json');
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message = 'Too many attempts. Try again later.') {
    super('TOO_MANY_REQUESTS', 429, message);
  }
}
