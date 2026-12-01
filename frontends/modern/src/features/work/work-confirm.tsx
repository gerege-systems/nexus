"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { PendingCall } from "@/shell/api";
import { useI18n } from "@/shared/i18n";

/**
 * A change the assistant asked to make on one of the person's connected
 * services (backend workspace/ai/confirm.go): which tool, on which service,
 * with what — and their yes or no. Nothing is changed until they confirm.
 */
export function WorkConfirm({
  call,
  busy,
  onConfirm,
  onCancel,
}: {
  call: PendingCall;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const args = call.args && Object.keys(call.args).length > 0 ? JSON.stringify(call.args, null, 2) : "";
  return (
    <div
      role="group"
      aria-label={t("work.confirm.title")}
      className="flex flex-col gap-3 rounded-[12px] border border-warning-border bg-warning-soft px-3.5 py-3 text-sm text-foreground"
    >
      <p className="m-0 flex items-center gap-2 font-semibold">
        <ShieldAlert aria-hidden className="size-4 text-warning" />
        {t("work.confirm.title")}
      </p>
      <p className="m-0 text-muted">{t("work.confirm.body", { connector: call.connector, tool: call.tool })}</p>
      {args && (
        <pre className="m-0 max-h-48 overflow-auto rounded-[8px] bg-surface p-2.5 font-mono text-xs whitespace-pre-wrap">{args}</pre>
      )}
      <div className="flex gap-2">
        <Button onClick={onConfirm} disabled={busy}>
          {t("work.confirm.run")}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={busy}>
          {t("work.confirm.cancel")}
        </Button>
      </div>
    </div>
  );
}
