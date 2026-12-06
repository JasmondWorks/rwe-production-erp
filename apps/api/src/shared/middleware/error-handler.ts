import type { ErrorRequestHandler, RequestHandler } from 'express';
import { Prisma } from '@prisma/client';

import { isProduction } from '../../config/env.js';
import { AppError, NotFoundError } from '../errors/index.js';
import { logger } from '../utils/logger.js';

export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(new NotFoundError('ROUTE_NOT_FOUND', 'No such endpoint'));
};

/**
 * The single error-to-HTTP mapping. Registered last, four params so Express
 * recognises it. Never leaks a stack, SQL or file path to the client.
 */
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = req.id ?? 'unknown';

  if (err instanceof AppError) {
    if (err.status >= 500) {
      logger.error({ err, requestId, userId: req.user?.id }, err.code);
    }
    res.status(err.status).json({
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    });
    return;
  }

  // Unique constraint — the generic mapping; modules that care throw their own
  // ConflictError with a specific code before reaching here.
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    res.status(409).json({
      error: { code: 'DUPLICATE_VALUE', message: 'That value is already taken', requestId },
    });
    return;
  }

  logger.error({ err, requestId, userId: req.user?.id }, 'Unhandled error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProduction ? 'Something went wrong' : String(err),
      requestId,
    },
  });
};
