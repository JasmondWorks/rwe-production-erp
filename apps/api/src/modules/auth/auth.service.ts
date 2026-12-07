import jwt from 'jsonwebtoken';

import { SESSION_TTL_SECONDS, env } from '../../config/env.js';
import { AppError, ForbiddenError, UnauthenticatedError } from '../../shared/errors/index.js';
import { hashPassword, verifyPassword } from '../../shared/utils/password.js';

import { authRepository } from './auth.repository.js';
import { toUserResponse } from './auth.mapper.js';
import type { ChangePasswordBody, LoginBody, UserResponse } from '@erp/contracts/modules/auth/dtos/index';

function issueSessionToken(userId: string, tokenVersion: number): string {
  return jwt.sign({ sub: userId, tv: tokenVersion }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: SESSION_TTL_SECONDS,
  });
}

export const authService = {
  /**
   * Identical error for an unknown email and a wrong password (FR-AUTH-02), so
   * the response cannot be used to enumerate accounts.
   */
  async login(input: LoginBody): Promise<{ user: UserResponse; token: string }> {
    const user = await authRepository.findByEmail(input.email);

    if (!user) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect');
    }

    const passwordMatches = await verifyPassword(user.passwordHash, input.password);
    if (!passwordMatches) {
      throw new AppError('INVALID_CREDENTIALS', 401, 'Email or password is incorrect');
    }

    if (!user.isActive) {
      throw new ForbiddenError('ACCOUNT_DISABLED', 'This account has been deactivated');
    }

    const now = new Date();
    await authRepository.touchLastLogin(user.id, now);

    return {
      user: toUserResponse({ ...user, lastLoginAt: now }),
      token: issueSessionToken(user.id, user.tokenVersion),
    };
  },

  async me(userId: string): Promise<UserResponse> {
    const user = await authRepository.findById(userId);
    if (!user || !user.isActive) throw new UnauthenticatedError();
    return toUserResponse(user);
  },

  /**
   * Clears mustChangePassword, which is what releases the password gate, and
   * issues a fresh session token so the user is not bounced back to login.
   *
   * Bumping tokenVersion retires every token issued before this change, so a
   * session stolen earlier — or one left open on a lost device — stops working
   * immediately rather than lingering until its 12-hour expiry.
   */
  async changePassword(
    userId: string,
    input: ChangePasswordBody,
  ): Promise<{ token: string }> {
    const user = await authRepository.findById(userId);
    if (!user) throw new UnauthenticatedError();

    const currentMatches = await verifyPassword(user.passwordHash, input.currentPassword);
    if (!currentMatches) {
      throw new AppError(
        'INVALID_CURRENT_PASSWORD',
        400,
        'Your current password is incorrect',
      );
    }

    const updated = await authRepository.updatePassword(userId, {
      passwordHash: await hashPassword(input.newPassword),
      mustChangePassword: false,
      tokenVersion: { increment: 1 },
    });

    return { token: issueSessionToken(userId, updated.tokenVersion) };
  },
};
