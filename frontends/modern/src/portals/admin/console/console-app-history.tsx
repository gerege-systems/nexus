"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * An app's history in the console's own store: every install, upgrade,
 * enable, disable, and uninstall an operator has done to it — the
 * `operator_audit` rows for this `console_app` target, newest first.
 */

import { useCallback, useEffect, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { cp, type ConsoleAppAudit } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { auditAction, auditReason } from "@/shared/audit-action";

export default function ConsoleAppHistory({ id, title, onClose }: { id: string; title: string; onClose: () => void }) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<ConsoleAppAudit[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setFailure("");
    try {
      const data = await cp.consoleAppHistory(id);
      setEntries(data.entries || []);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    void load();
  }, [load]);

  // The server does not promise an order; newest first is what a timeline
  // means here.
  const sorted = [...entries].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent showClose={false} className="space-y-4">
        <DialogHeader className="pb-0">
          <DialogTitle>{t("cp.apps.history_title")}</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>

        {failure && (
          <Alert variant="danger" live>
            {failure}
          </Alert>
        )}

        {loading ? (
          <p className="text-sm text-foreground-muted">{t("base.message.loading")}</p>
        ) : failure ? null : sorted.length === 0 ? (
          <p className="text-sm text-foreground-muted">{t("cp.apps.history_empty")}</p>
        ) : (
          <ol className="max-h-96 space-y-3 overflow-y-auto">
            {sorted.map((entry) => (
              <li key={entry.id} className="border-b border-border pb-3 last:border-0">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-sm font-semibold text-foreground">{auditAction(entry.action, t)}</span>
                  <span className="text-xs text-foreground-muted">{formatMoment(entry.created_at)}</span>
                </div>
                <p className="mt-0.5 text-xs text-foreground-muted">{entry.operator_email}</p>
                {entry.reason && <p className="mt-0.5 text-xs text-foreground-muted">{auditReason(entry.reason, t)}</p>}
              </li>
            ))}
          </ol>
        )}

        <DialogFooter className="pt-2">
          <Button variant="outline" onClick={onClose}>
            {t("base.action.close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
