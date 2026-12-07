import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import { usersService } from './users.service.js';
import type { CreateUserBody, ListUsersQuery, UpdateUserBody } from '@erp/contracts/modules/users/dtos/index';

export const usersController = {
  list: (async (req, res) => {
    const { users, meta } = await usersService.list(req.valid.query as ListUsersQuery);
    ok(res, users, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { user: await usersService.getById(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    created(res, await usersService.create(req.valid.body as CreateUserBody));
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const user = await usersService.update(
      id,
      req.valid.body as UpdateUserBody,
      req.user!,
    );
    ok(res, { user });
  }) satisfies RequestHandler,

  resetPassword: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, await usersService.resetPassword(id));
  }) satisfies RequestHandler,
};
