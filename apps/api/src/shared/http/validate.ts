import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodType } from 'zod';

import { ValidationError, type ErrorDetail } from '../errors/index.js';

export interface ValidationSchemas {
  params?: ZodType;
  query?: ZodType;
  body?: ZodType;
}

/**
 * Express 5 makes req.query read-only, so parsed values land on req.valid.
 * Controllers can trust req.valid is populated and typed by the route's schema.
 */
export const validate = (schemas: ValidationSchemas): RequestHandler =>
  (req: Request, _res: Response, next: NextFunction) => {
    const issues: ErrorDetail[] = [];
    req.valid = {};

    for (const key of ['params', 'query', 'body'] as const) {
      const schema = schemas[key];
      if (!schema) continue;

      const result = schema.safeParse(req[key]);
      if (result.success) {
        req.valid[key] = result.data;
      } else {
        issues.push(
          ...result.error.issues.map((issue) => ({
            in: key,
            path: issue.path.join('.'),
            message: issue.message,
          })),
        );
      }
    }

    if (issues.length > 0) return next(new ValidationError(issues));
    next();
  };
