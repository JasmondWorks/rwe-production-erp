import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';

import { env } from '../../config/env.js';
import { ForbiddenError, UnsupportedMediaTypeError } from '../errors/index.js';

export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.headers['x-request-id'];
  req.id = typeof incoming === 'string' && incoming.length <= 64 ? incoming : randomUUID().slice(0, 8);
  res.setHeader('x-request-id', req.id);
  next();
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence, paired with the SameSite=Lax cookie and the same-origin proxy:
 * a mutation must declare JSON and must carry an Origin matching WEB_ORIGIN.
 * A browser will not let a cross-site page forge either one.
 */
export const jsonOnlyMutations: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const hasBody = req.headers['content-length'] !== '0' && req.headers['content-length'] !== undefined;
  const contentType = req.headers['content-type'];

  if (hasBody && (!contentType || !contentType.includes('application/json'))) {
    return next(new UnsupportedMediaTypeError());
  }

  next();
};

export const originCheck: RequestHandler = (req, _res, next) => {
  if (SAFE_METHODS.has(req.method)) return next();

  const origin = req.headers.origin;

  // Non-browser clients (curl, server-to-server, tests) send no Origin at all.
  if (origin === undefined) return next();

  if (origin !== env.WEB_ORIGIN) {
    return next(new ForbiddenError('ORIGIN_NOT_ALLOWED', 'Request origin is not allowed'));
  }

  next();
};
