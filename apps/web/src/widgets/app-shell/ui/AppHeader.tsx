import { LogoutButton } from '@/features/auth/logout';
import { RoleBadge, UserAvatar, type User } from '@/entities/user';
import { APP_NAME } from '@/shared/config/env';

export function AppHeader({ user }: { user: User }) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-border px-4 md:px-6">
      <span className="text-sm font-semibold text-foreground">{APP_NAME}</span>

      <div className="flex items-center gap-3">
        <RoleBadge role={user.role} className="hidden sm:inline-flex" />
        <UserAvatar name={user.name} size={28} />
        <span className="hidden text-sm text-muted-foreground sm:inline">{user.name}</span>
        <LogoutButton />
      </div>
    </header>
  );
}
