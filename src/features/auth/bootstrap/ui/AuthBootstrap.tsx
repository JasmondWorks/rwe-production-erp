'use client';

import { useBootstrapAuth } from '../model/useBootstrapAuth';

/** Side-effect only — renders nothing. Mounted once in app/providers.tsx. */
export function AuthBootstrap() {
  useBootstrapAuth();
  return null;
}
