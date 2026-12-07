import type { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { generateTemporaryPassword, hashPassword } from '../../shared/utils/password.js';
import { toUserResponse } from '../auth/auth.mapper.js';
import type { UserResponse } from '@erp/contracts/modules/auth/dtos/index';
import type { AuthUser } from '../../types/express.js';

import { usersRepository } from './users.repository.js';
import type {
  CreateUserBody,
  CreateUserResponse,
  ListUsersQuery,
  ResetPasswordResponse,
  UpdateUserBody,
} from '@erp/contracts/modules/users/dtos/index';

/**
 * Guards FR-AUTH-10: the last active admin cannot be demoted or deactivated,
 * and an admin cannot deactivate themselves. Checked before any write.
 */
async function assertAdminFloorHolds(
  target: { id: string; role: string; isActive: boolean },
  patch: UpdateUserBody,
  actor: AuthUser,
): Promise<void> {
  const losesAdmin =
    target.role === 'ADMIN' &&
    target.isActive &&
    ((patch.role !== undefined && patch.role !== 'ADMIN') || patch.isActive === false);

  if (!losesAdmin) return;

  if (target.id === actor.id && patch.isActive === false) {
    throw new ConflictError('CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account');
  }

  const activeAdmins = await usersRepository.countActiveAdmins();
  if (activeAdmins <= 1) {
    throw new ConflictError(
      'LAST_ADMIN',
      'The last active admin cannot be deactivated or demoted',
    );
  }
}

export const usersService = {
  async list(
    query: ListUsersQuery,
  ): Promise<{ users: UserResponse[]; meta: PageMeta }> {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { email: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      usersRepository.list(where, (query.page - 1) * query.limit, query.limit),
      usersRepository.count(where),
    ]);

    return {
      users: rows.map(toUserResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<UserResponse> {
    const user = await usersRepository.findById(id);
    if (!user) throw new NotFoundError('USER_NOT_FOUND', 'No such user');
    return toUserResponse(user);
  },

  /** The temporary password is returned once here and never retrievable again. */
  async create(input: CreateUserBody): Promise<CreateUserResponse> {
    if (await usersRepository.findByEmail(input.email)) {
      throw new ConflictError('EMAIL_TAKEN', 'That email is already registered');
    }

    const temporaryPassword = generateTemporaryPassword();

    const user = await usersRepository.insert({
      name: input.name,
      email: input.email,
      role: input.role,
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
    });

    return { user: toUserResponse(user), temporaryPassword };
  },

  async update(id: string, patch: UpdateUserBody, actor: AuthUser): Promise<UserResponse> {
    const target = await usersRepository.findById(id);
    if (!target) throw new NotFoundError('USER_NOT_FOUND', 'No such user');

    await assertAdminFloorHolds(target, patch, actor);

    // Mapped field by field — never hand a request body to Prisma.
    const updated = await usersRepository.update(id, {
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.role === undefined ? {} : { role: patch.role }),
      ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
    });

    return toUserResponse(updated);
  },

  async resetPassword(id: string): Promise<ResetPasswordResponse> {
    const target = await usersRepository.findById(id);
    if (!target) throw new NotFoundError('USER_NOT_FOUND', 'No such user');

    const temporaryPassword = generateTemporaryPassword();

    // Bumping tokenVersion kicks the user out of any session they still have
    // open — the point of a reset is that the old credential stops working.
    await usersRepository.update(id, {
      passwordHash: await hashPassword(temporaryPassword),
      mustChangePassword: true,
      tokenVersion: { increment: 1 },
    });

    return { temporaryPassword };
  },
};
