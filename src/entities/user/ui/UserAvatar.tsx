import Image from 'next/image';

import { cn } from '@/shared/utils/cn';

import type { User } from '../model/types';

export interface UserAvatarProps {
  user: Pick<User, 'firstName' | 'lastName'> & { avatarUrl?: string | null };
  size?: number;
  className?: string;
}

export function UserAvatar({ user, size = 36, className }: UserAvatarProps) {
  const initials = `${user.firstName.at(0) ?? ''}${user.lastName.at(0) ?? ''}`;

  if (user.avatarUrl) {
    return (
      <Image
        src={user.avatarUrl}
        alt={`${user.firstName} ${user.lastName}`}
        width={size}
        height={size}
        className={cn('rounded-full object-cover', className)}
      />
    );
  }

  return (
    <span
      aria-hidden
      style={{ width: size, height: size }}
      className={cn(
        'inline-flex items-center justify-center rounded-full bg-neutral-200 text-xs font-semibold text-neutral-700',
        className,
      )}
    >
      {initials.toUpperCase()}
    </span>
  );
}
