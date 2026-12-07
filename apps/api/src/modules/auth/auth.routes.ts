import { Router } from 'express';

import { authenticate } from '../../shared/middleware/authenticate.js';
import { loginRateLimit } from '../../shared/middleware/rate-limit.js';
import { validate } from '../../shared/http/validate.js';

import { authController } from './auth.controller.js';
import { changePasswordBody, loginBody } from '@erp/contracts/modules/auth/dtos/index';

export const authRoutes = Router();

authRoutes.post('/login', loginRateLimit, validate({ body: loginBody }), authController.login);

// me, logout and change-password deliberately skip passwordGate: they stay
// reachable while mustChangePassword is true (FR-AUTH-06).
authRoutes.post('/logout', authenticate, authController.logout);
authRoutes.get('/me', authenticate, authController.me);
authRoutes.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordBody }),
  authController.changePassword,
);
