import { apiClient } from '@/shared/api/client';
import { AUTH_ENDPOINTS } from '@/shared/constants';

import type { AuthSession, UserProfile } from '../model/types';

export interface LoginPayload {
  email: string;
  password: string;
}

export const userApi = {
  async login(payload: LoginPayload): Promise<AuthSession> {
    const { data } = await apiClient.post<AuthSession>(
      AUTH_ENDPOINTS.LOGIN,
      payload,
    );
    return data;
  },

  async logout(): Promise<void> {
    await apiClient.post(AUTH_ENDPOINTS.LOGOUT);
  },

  async getProfile(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>(AUTH_ENDPOINTS.PROFILE);
    return data;
  },
};
