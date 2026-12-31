'use client';

import React, { useEffect, useId, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './button';

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  tone?: 'danger' | 'warning' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.returnValue = '';
      dialog.close();
    }
  }, [open]);

  function handleClose() {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const returnValue = dialog.returnValue;
    dialog.returnValue = '';
    if (returnValue === 'confirm') {
      onConfirm();
    } else {
      onCancel();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={descId}
      onClose={handleClose}
      onCancel={(event) => {
        if (busy) {
          event.preventDefault();
        }
      }}
      className="w-[min(92vw,460px)] rounded-[24px] border border-white/90 bg-white/95 p-0 text-foreground shadow-[inset_0_1px_0_#fff,0_24px_60px_rgba(31,45,75,0.22)] backdrop-blur-xl"
    >
      <div className="space-y-4 p-6">
        <div className="flex items-start gap-3">
          {tone === 'danger' || tone === 'warning' ? (
            <div
              className={
                tone === 'danger'
                  ? 'rounded-full bg-rose-100 p-2 text-rose-700'
                  : 'rounded-full bg-amber-100 p-2 text-warn-text'
              }
              aria-hidden="true"
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <h2 id={titleId} className="font-display text-lg font-bold text-foreground">
              {title}
            </h2>
            <p id={descId} className="text-sm text-muted">
              {description}
            </p>
          </div>
        </div>

        <form method="dialog" className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="submit"
            value="cancel"
            variant="outline"
            disabled={busy}
            autoFocus={tone === 'danger' || tone === 'warning'}
          >
            {cancelLabel}
          </Button>
          <Button
            type="submit"
            value="confirm"
            variant={tone === 'danger' ? 'danger' : tone === 'warning' ? 'warning' : 'primary'}
            loading={busy}
            autoFocus={tone === 'primary'}
          >
            {confirmLabel}
          </Button>
        </form>
      </div>
    </dialog>
  );
}
