"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState, type ReactNode } from "react";
import { Alert, Button, Textarea } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { describeError } from "@/shared/api/error";
import { StackedSheet } from "@/shared/motion";

const LIMIT = 200;

/**
 * An act on somebody's money that has to say why: freezing, unfreezing,
 * closing an AML flag. Stacked over whatever it acts on, so the operator still
 * sees the account behind it.
 *
 * `required` is the route's rule, not the screen's: the freeze routes refuse
 * an empty reason (it is what the next operator unfreezes on), the AML review
 * takes an optional note. Both stop at 200 characters, as the ledger does.
 */
export function ReasonSheet({
  open,
  onOpenChange,
  title,
  description,
  label,
  confirmLabel,
  destructive,
  required,
  children,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label: string;
  confirmLabel: string;
  destructive?: boolean;
  required: boolean;
  children?: ReactNode;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmed = reason.trim();
  const valid = (!required || trimmed.length > 0) && trimmed.length <= LIMIT;

  function close() {
    onOpenChange(false);
    setReason("");
    setError("");
  }

  async function confirm() {
    setSaving(true);
    setError("");
    try {
      await onConfirm(trimmed);
      close();
    } catch (err) {
      setError(describeError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      title={title}
      description={description}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={close}>
            {t("base.action.cancel")}
          </Button>
          <Button
            variant={destructive ? "destructive" : "primary"}
            className="flex-1"
            loading={saving}
            disabled={!valid}
            onClick={() => void confirm()}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {children}
      <Textarea
        label={label}
        required={required}
        maxLength={LIMIT}
        minRows={3}
        autoResize
        value={reason}
        helperText={t("bank.office.reason_count", { count: trimmed.length, limit: LIMIT })}
        onChange={(event) => setReason(event.target.value)}
      />
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
