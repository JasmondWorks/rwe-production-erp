'use client';

import { type ReactNode, useEffect, useRef } from 'react';

import { cn } from '@/shared/utils/cn';

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Modal({ isOpen, onClose, title, children, className }: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
  }, [isOpen]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      className={cn(
        'w-full max-w-md rounded-lg border border-border bg-card p-6 backdrop:bg-black/40',
        'm-auto open:flex open:flex-col open:gap-4',
        className,
      )}
    >
      {title ? <h2 className="text-lg font-semibold text-foreground">{title}</h2> : null}
      {children}
    </dialog>
  );
}
