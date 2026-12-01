"use client";

import * as React from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { uiStrings } from "@/components/ui/strings";

// Not in shadcn (its nearest is `alert-dialog`); kept with the former gerege-ui library's API: `onConfirm` may
// be async — the confirm button spins, a throw is shown in the dialog (`formatError`).
type ConfirmationDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  confirmVariant?: ButtonProps["variant"];
  onConfirm: () => void | Promise<void>;
  loading?: boolean;
  formatError?: (err: unknown) => React.ReactNode;
};

function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  confirmVariant = "primary",
  onConfirm,
  loading,
  formatError,
}: ConfirmationDialogProps) {
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<React.ReactNode>(null);
  const busy = !!loading || running;

  const confirm = async () => {
    setError(null);
    setRunning(true);
    try {
      await onConfirm();
    } catch (err) {
      setError(formatError ? formatError(err) : uiStrings.errorState.genericDescription);
    } finally {
      setRunning(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setError(null);
        onOpenChange(next);
      }}
    >
      <DialogContent size="sm" {...(description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={busy}>
              {cancelLabel ?? uiStrings.confirmationDialog.cancel}
            </Button>
          </DialogClose>
          <Button variant={confirmVariant} loading={busy} onClick={confirm}>
            {confirmLabel ?? uiStrings.confirmationDialog.confirm}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export { ConfirmationDialog, type ConfirmationDialogProps };
