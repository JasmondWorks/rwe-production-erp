'use client';

import { useState } from 'react';
import { KeyRound } from 'lucide-react';

import { Alert, AlertDescription, AlertTitle, Button } from '@/shared/ui';

interface TemporaryPasswordNoticeProps {
  name: string;
  temporaryPassword: string;
  onDismiss: () => void;
}

/** Shown once (FFR-15). Dismissing it loses the password for good. */
export function TemporaryPasswordNotice({
  name,
  temporaryPassword,
  onDismiss,
}: TemporaryPasswordNoticeProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(temporaryPassword);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <Alert variant="warning">
      <KeyRound />
      <AlertTitle>Temporary password for {name}</AlertTitle>
      <AlertDescription>
        <p>
          Copy this now — it is shown once and cannot be retrieved again. {name} must
          change it at first sign-in.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <code className="rounded-md border border-border bg-card px-3 py-2 font-mono text-sm text-foreground">
            {temporaryPassword}
          </code>
          <Button type="button" variant="secondary" size="sm" onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>
      </AlertDescription>
    </Alert>
  );
}
