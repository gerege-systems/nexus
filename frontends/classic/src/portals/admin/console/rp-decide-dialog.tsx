"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useState } from "react";

import { cp, type RPApplication } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";
import { Button, Dialog, DialogContent, DialogHeader, DialogTitle, Textarea } from "@gerege-systems/ui";

export type Decision = "APPROVED" | "REJECTED";

/** Deciding an RP application, once, with a note the developer reads beside the status. */
export default function DecideDialog({
  row,
  decision,
  onClose,
  onDone,
}: {
  row: RPApplication;
  decision: Decision;
  onClose: () => void;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const title = t(decision === "APPROVED" ? "cp.rp.approve" : "cp.rp.reject");

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.decideRPApplication(row.id, decision, note);
      onDone();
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
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>
            {title} — {row.ca_application_id}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-foreground">{row.org_name}</p>
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          <Textarea
            label={t("cp.rp.note")}
            rows={3}
            maxLength={2000}
            required={decision === "REJECTED"}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy} variant={decision === "REJECTED" ? "destructive" : "primary"}>
              {title}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
