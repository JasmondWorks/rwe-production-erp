import { ROLE_LABELS, type Role } from '@/shared/config/roles';
import { cn } from '@/shared/utils/cn';

const variants: Record<Role, string> = {
  ADMIN: 'bg-brand-primaryVeryLight text-brand-primary',
  STORE: 'bg-muted text-foreground',
  PRODUCTION: 'bg-muted text-foreground',
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium',
        variants[role],
        className,
      )}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}
