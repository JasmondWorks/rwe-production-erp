import type { RequestHandler } from 'express';

import { ForbiddenError, UnauthenticatedError } from '../errors/index.js';

/**
 * While mustChangePassword is true only me, logout and change-password are
 * reachable (FR-AUTH-06). Those three routes simply don't mount this gate.
 */
export const passwordGate: RequestHandler = (req, _res, next) => {
  if (!req.user) return next(new UnauthenticatedError());

  if (req.user.mustChangePassword) {
    return next(
      new ForbiddenError(
        'PASSWORD_CHANGE_REQUIRED',
        'You must change your password before continuing',
      ),
    );
  }

  next();
};
