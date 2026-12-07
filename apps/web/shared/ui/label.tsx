'use client';

import * as LabelPrimitive from '@radix-ui/react-label';
import { type ComponentProps } from 'react';

import { cn } from '@/shared/lib/utils';

export function Label({
  className,
  ...props
}: ComponentProps<typeof LabelPrimitive.Root>) {
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex items-center gap-1 text-sm font-medium leading-none text-foreground select-none',
        'group-data-[disabled=true]/field:opacity-50',
        className,
      )}
      {...props}
    />
  );
}
