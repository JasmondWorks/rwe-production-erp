import type { RequestHandler } from 'express';

import type { Role } from '@erp/contracts/shared/schemas';
import { ForbiddenError, UnauthenticatedError } from '../errors/index.js';

/** Route-level role gate. The permission matrix lives in permissions.ts. */
export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new UnauthenticatedError());
    if (!roles.includes(req.user.role)) return next(new ForbiddenError());
    next();
  };
