import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';

import { SESSION_COOKIE, env } from '../../config/env.js';
import { prisma } from '../db/prisma.js';
import { UnauthenticatedError } from '../errors/index.js';

interface SessionClaims {
  sub: string;
}

/**
 * Verifies the session JWT, then loads the user fresh from the database so a
 * role change or deactivation takes effect on the very next request
 * (FR-AUTH-11). The JWT carries only `sub` — never role or flags.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (typeof token !== 'string' || token.length === 0) {
    return next(new UnauthenticatedError());
  }

  let claims: SessionClaims;
  try {
    claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as SessionClaims;
  } catch {
    return next(new UnauthenticatedError());
  }

  const user = await prisma.user.findUnique({
    where: { id: claims.sub },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      isActive: true,
      mustChangePassword: true,
    },
  });

  if (!user || !user.isActive) {
    return next(new UnauthenticatedError());
  }

  req.user = user;
  next();
};
