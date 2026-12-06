import type { UserRole } from '@/shared/config/roles';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
}

export interface UserProfile extends User {
  avatarUrl: string | null;
  phone: string | null;
  onboardingComplete: boolean;
  createdAt: string;
}

export interface AuthSession {
  accessToken: string;
  user: UserProfile;
}
