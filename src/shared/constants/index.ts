export const COOKIE_NAMES = {
  SESSION: 'session',
  ROLE: 'role',
  ONBOARDING_COMPLETE: 'onboarding_complete',
} as const;

export const QUERY_STALE_TIME = 60 * 1000;
export const QUERY_GC_TIME = 5 * 60 * 1000;

export const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login',
  LOGOUT: '/auth/logout',
  REFRESH: '/auth/refresh',
  PROFILE: '/auth/me',
} as const;
