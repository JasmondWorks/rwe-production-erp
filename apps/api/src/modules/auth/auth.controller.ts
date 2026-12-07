import type { RequestHandler } from 'express';

import { noContent, ok } from '../../shared/http/respond.js';
import { clearSessionCookie, setSessionCookie } from '../../shared/http/session-cookie.js';

import { authService } from './auth.service.js';
import type { ChangePasswordBody, LoginBody } from '@erp/contracts/modules/auth/dtos/index';

export const authController = {
  login: (async (req, res) => {
    const { user, token } = await authService.login(req.valid.body as LoginBody);
    setSessionCookie(res, token);
    ok(res, { user });
  }) satisfies RequestHandler,

  logout: ((_req, res) => {
    clearSessionCookie(res);
    noContent(res);
  }) satisfies RequestHandler,

  me: (async (req, res) => {
    ok(res, { user: await authService.me(req.user!.id) });
  }) satisfies RequestHandler,

  changePassword: (async (req, res) => {
    const { token } = await authService.changePassword(
      req.user!.id,
      req.valid.body as ChangePasswordBody,
    );
    setSessionCookie(res, token);
    noContent(res);
  }) satisfies RequestHandler,
};
