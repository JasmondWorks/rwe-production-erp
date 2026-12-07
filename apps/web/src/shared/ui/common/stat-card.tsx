import type { ReactNode } from 'react';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { cn } from '@/shared/utils/cn';

export interface StatCardProps {
  label: string;
  value: ReactNode;
  description?: string;
  icon?: ReactNode;
  /** Draws the eye to a number that needs acting on, e.g. low stock. */
  tone?: 'default' | 'warning' | 'destructive';
  footer?: ReactNode;
  className?: string;
}

const toneStyles: Record<NonNullable<StatCardProps['tone']>, string> = {
  default: 'text-foreground',
  warning: 'text-status-low',
  destructive: 'text-destructive',
};

export function StatCard({
  label,
  value,
  description,
  icon,
  tone = 'default',
  footer,
  className,
}: StatCardProps) {
  return (
    <Card className={cn('gap-3', className)}>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <CardTitle className="text-xs font-medium text-muted-foreground">
            {label}
          </CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {icon ? (
          <span className="shrink-0 text-muted-foreground [&_svg]:size-4">{icon}</span>
        ) : null}
      </CardHeader>
      <CardContent
        className={cn('numeric text-2xl font-semibold leading-none', toneStyles[tone])}
      >
        {value}
      </CardContent>
      {footer ? <CardContent className="text-sm text-muted-foreground">{footer}</CardContent> : null}
    </Card>
  );
}
