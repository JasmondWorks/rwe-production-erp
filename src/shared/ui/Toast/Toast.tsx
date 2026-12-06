'use client';

import { cn } from '@/shared/utils/cn';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastProps {
  message: string;
  variant?: ToastVariant;
  onDismiss?: () => void;
}

const variantStyles: Record<ToastVariant, string> = {
  success: 'border-green-200 bg-green-50 text-green-900',
  error: 'border-red-200 bg-red-50 text-red-900',
  info: 'border-neutral-200 bg-white text-neutral-900',
};

export function Toast({ message, variant = 'info', onDismiss }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-start gap-3 rounded-md border px-4 py-3 text-sm shadow-sm',
        variantStyles[variant],
      )}
    >
      <p className="flex-1">{message}</p>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="text-current/60 hover:text-current"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}
