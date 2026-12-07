'use client';

import { Toaster as Sonner, toast, type ToasterProps } from 'sonner';

/**
 * shadcn's canonical toast layer. Styled through tokens rather than Sonner's
 * own theme so success and error match the rest of the product.
 */
export function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            'group toast !rounded-md !border !border-border !bg-popover !text-popover-foreground !shadow-none',
          description: '!text-muted-foreground',
          actionButton: '!bg-primary !text-primary-foreground',
          cancelButton: '!bg-muted !text-foreground',
          error: '!border-destructive/30 !bg-destructive/5 !text-destructive',
          success: '!border-success/30 !bg-status-completed-bg !text-status-completed',
          warning: '!border-warning/30 !bg-status-low-bg !text-status-low',
        },
      }}
      {...props}
    />
  );
}

export { toast };
