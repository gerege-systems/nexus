"use client";

/**
 * How the console confirms a dangerous action: one dialog, one button.
 *
 * One hook rather than a dialog per screen, so every write in this console
 * confirms, reports a failure and reloads the same way.
 *
 *     const action = useAction();
 *     action.run({
 *       title: t("cp.action.suspend"),
 *       perform: () => cp.suspend(tenant.id),
 *       onDone: reload,
 *     });
 */
import React, { useCallback, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

interface Request {
  title: string;
  /** What the operator is about to do to what, in one line. */
  detail?: string;
  perform: () => Promise<unknown>;
  onDone?: () => void;
  /** Destructive actions get the red button. */
  danger?: boolean;
}

export function useAction() {
  const [request, setRequest] = useState<Request | null>(null);
  const run = useCallback((next: Request) => setRequest(next), []);
  const dialog = request ? <ActionDialog request={request} onClose={() => setRequest(null)} /> : null;
  return { run, dialog };
}

function ActionDialog({ request, onClose }: { request: Request; onClose: () => void }) {
  const { t } = useI18n();
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure(null);
    try {
      await request.perform();
      request.onDone?.();
      onClose();
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent showClose={false} {...(request.detail ? {} : { "aria-describedby": undefined })}>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader className="pb-0">
            <DialogTitle>{request.title}</DialogTitle>
            {request.detail && <DialogDescription>{request.detail}</DialogDescription>}
          </DialogHeader>

          {failure && (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          )}

          <DialogFooter className="pt-2">
            <Button variant="outline" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" variant={request.danger ? "destructive" : "primary"} loading={busy}>
              {t("cp.action.confirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
