'use client';

import { AlertTriangle } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  /** Shown so a user can quote it in a bug report. */
  requestId?: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Could not load this',
  message = 'Something went wrong. Please try again.',
  requestId,
  onRetry,
}: ErrorStateProps) {
  return (
    <Alert variant="destructive">
      <AlertTriangle />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{message}</p>
        {requestId ? (
          <p className="font-mono text-xs opacity-80">Reference: {requestId}</p>
        ) : null}
        {onRetry ? (
          <Button type="button" variant="secondary" size="sm" className="mt-1" onClick={onRetry}>
            Retry
          </Button>
        ) : null}
      </AlertDescription>
    </Alert>
  );
}
