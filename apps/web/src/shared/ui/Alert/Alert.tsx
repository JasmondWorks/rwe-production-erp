import type { ReactNode } from 'react';

import { cn } from '@/shared/utils/cn';

export type AlertVariant = 'error' | 'success' | 'warning' | 'info';

export interface AlertProps {
  variant?: AlertVariant;
  title?: string;
  children: ReactNode;
  className?: string;
}

const variantStyles: Record<AlertVariant, string> = {
  error: 'border-destructive/30 bg-destructive/5 text-destructive',
  success: 'border-success/30 bg-success/5 text-success',
  warning: 'border-warning/30 bg-warning/5 text-warning',
  info: 'border-border bg-muted text-foreground',
};

export function Alert({ variant = 'info', title, children, className }: AlertProps) {
  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={cn('rounded-md border px-4 py-3 text-sm', variantStyles[variant], className)}
    >
      {title ? <p className="font-medium">{title}</p> : null}
      <div className={cn(title && 'mt-1')}>{children}</div>
    </div>
  );
}
