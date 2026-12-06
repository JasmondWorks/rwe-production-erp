import { z } from 'zod';

import { userResponse } from './schema';

export type { UserResponse as User, Role } from './schema';

/** Shape of the /auth/me and /auth/login payloads. */
export const sessionUserPayload = z.object({ user: userResponse });
export type SessionUserPayload = z.infer<typeof sessionUserPayload>;
