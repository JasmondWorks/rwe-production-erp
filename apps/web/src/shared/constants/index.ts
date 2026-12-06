export const QUERY_STALE_TIME = 5 * 60 * 1000;
export const QUERY_GC_TIME = 10 * 60 * 1000;

export const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login',
  LOGOUT: '/auth/logout',
  ME: '/auth/me',
  CHANGE_PASSWORD: '/auth/change-password',
} as const;

export const USER_ENDPOINTS = {
  LIST: '/users',
  byId: (id: string) => `/users/${id}`,
  resetPassword: (id: string) => `/users/${id}/reset-password`,
} as const;

export const PAGE_SIZE = 20;
