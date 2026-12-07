"use client";

import { useState } from "react";

import { Button } from "@/shared/ui/button";
import Modal from "@/shared/ui/modal";
import { Alert, AlertDescription } from "@/shared/ui/alert";
import { P } from "@/shared/ui/typography";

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
    <Modal
      isOpen
      onClose={onDismiss}
      title={`Temporary password for ${name}`}
      subtitle="Shown once. Copy it now — it cannot be retrieved again."
      confirmText="Done"
      onConfirm={onDismiss}
    >
      <div className="flex flex-col gap-3">
        <Alert variant="warning">
          <AlertDescription>
            <P>
              Share this directly with {name}. They must change it at first
              sign-in.
            </P>
          </AlertDescription>
        </Alert>

        <div className="flex flex-wrap items-center gap-2">
          <code className="rounded-md border border-card-line bg-card-fill px-3 py-2 font-mono text-body-sm text-text-1">
            {temporaryPassword}
          </code>
          <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
