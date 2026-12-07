import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { type ComponentProps } from 'react';

import { cn } from '@/shared/utils/cn';

/**
 * Domain variants read from status tokens, so recolouring a batch status or the
 * low-stock flag is one edit in globals.css rather than a hunt through badges.
 */
const badgeVariants = cva(
  cn(
    'inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md',
    'border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
    "[&>svg]:pointer-events-none [&>svg:not([class*='size-'])]:size-3",
  ),
  {
    variants: {
      variant: {
        default: 'border-transparent bg-brand-primaryVeryLight text-brand-primary',
        secondary: 'border-transparent bg-muted text-foreground',
        outline: 'border-border text-foreground',
        destructive:
          'border-transparent bg-destructive/10 text-destructive dark:bg-destructive/20',
        success: 'border-transparent bg-status-completed-bg text-status-completed',
        warning: 'border-transparent bg-status-low-bg text-status-low',

        draft: 'border-transparent bg-status-draft-bg text-status-draft',
        completed: 'border-transparent bg-status-completed-bg text-status-completed',
        cancelled: 'border-transparent bg-status-cancelled-bg text-status-cancelled',
        low: 'border-transparent bg-status-low-bg text-status-low',
      },
    },
    defaultVariants: { variant: 'default' },
  },
);

export interface BadgeProps
  extends ComponentProps<'span'>,
    VariantProps<typeof badgeVariants> {
  asChild?: boolean;
}

export function Badge({ className, variant, asChild = false, ...props }: BadgeProps) {
  const Comp = asChild ? Slot : 'span';

  return (
    <Comp
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { badgeVariants };
