"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState, type ReactNode } from "react";
import { Alert, Button, Checkbox, Textarea } from "@gerege-systems/ui";
import { Download, KeyRound } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { StackedSheet } from "@/shared/motion";
import { CopyButton, IconChip } from "./parts";
import { describeMiniappError } from "./form";

/**
 * A secret, shown the one time it exists.
 *
 * The module keeps only a client secret's hash, and seals the webhook secret
 * where no screen can read it back, so this sheet is the only place either is
 * ever visible. It does not close on a stray click or Escape until the person
 * says they have saved it: a sheet that slid away under a mis-tap would be a
 * secret nobody has and a rotation to do again. Closing drops the value —
 * nothing here is cached or stored.
 *
 * `download` offers the secret as a file (an `.env` of the lines a server
 * reads), made in the browser from what is on screen: nothing is fetched, so
 * the file is as once-only as the sheet. `children` is what goes below the
 * secret — the lines to paste, a request that proves the key works.
 */
export function SecretSheet({
  secret,
  title,
  clientId,
  download,
  children,
  onClose,
}: {
  secret: string | null;
  title: string;
  clientId?: string;
  download?: { filename: string; content: string } | null;
  children?: ReactNode;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [saved, setSaved] = useState(false);
  // The last secret shown, so the sheet keeps its content while it slides out.
  const [shown, setShown] = useState(secret);
  if (secret && secret !== shown) setShown(secret);

  function close() {
    setSaved(false);
    onClose();
  }

  return (
    <StackedSheet
      open={!!secret}
      onOpenChange={(open) => {
        if (!open && saved) close();
      }}
      title={title}
      description={t("miniapp.secret.subtitle")}
      footer={
        <Button variant="primary" className="w-full" disabled={!saved} onClick={close}>
          {t("miniapp.secret.done")}
        </Button>
      }
    >
      <Alert variant="warning" title={t("miniapp.secret.once_title")}>
        {t("miniapp.secret.once_body")}
      </Alert>
      {clientId ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-foreground">client_id</p>
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 py-1 ps-3 pe-1">
            <code className="min-w-0 flex-1 truncate py-1 font-mono text-xs">{clientId}</code>
            <CopyButton value={clientId} label={t("miniapp.credentials.copy_client_id")} />
          </div>
        </div>
      ) : null}
      <div className="space-y-1.5">
        <p className="flex items-center gap-2 text-sm font-medium text-foreground">
          <IconChip tone="accent">
            <KeyRound />
          </IconChip>
          {t("miniapp.secret.value")}
        </p>
        <div className="flex items-center gap-2 rounded-lg border border-accent bg-accent-soft py-1 ps-3 pe-1">
          <code data-testid="miniapp-secret" className="min-w-0 flex-1 break-all py-1 font-mono text-xs text-foreground select-all">
            {shown}
          </code>
          {shown ? <CopyButton value={shown} label={t("miniapp.secret.copy")} /> : null}
        </div>
      </div>
      {download ? (
        <Button
          variant="outline"
          size="sm"
          leadingIcon={<Download aria-hidden />}
          onClick={() => saveText(download.filename, download.content)}
        >
          {t("miniapp.secret.download", { file: download.filename })}
        </Button>
      ) : null}
      {children}
      <Checkbox
        label={t("miniapp.secret.saved")}
        description={t("miniapp.secret.saved_hint")}
        checked={saved}
        onCheckedChange={(value) => setSaved(value === true)}
      />
    </StackedSheet>
  );
}

/**
 * Saves `content` as a file named `filename`, made here rather than fetched —
 * for a secret, the only copy there will ever be. A browser that cannot make
 * one (no object URLs) leaves the copy button as the way.
 */
export function saveText(filename: string, content: string) {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // After the click has handed the file over, not before.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * "Are you sure", stacked over whatever it confirms so the person still sees
 * it behind. Used for what cannot be taken back: rotating a secret (the old one
 * stops working at once) and sending an app to review (it freezes until the
 * operator answers).
 */
export function ConfirmSheet({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  destructive,
  children,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel: string;
  destructive?: boolean;
  children?: ReactNode;
  onConfirm: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function close() {
    onOpenChange(false);
    setError("");
  }

  async function confirm() {
    setSaving(true);
    setError("");
    try {
      await onConfirm();
      close();
    } catch (err) {
      setError(describeMiniappError(err, t));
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
          <Button variant={destructive ? "destructive" : "primary"} className="flex-1" loading={saving} onClick={() => void confirm()}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      {children}
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

const NOTE_LIMIT = 500;

/**
 * A review decision and the words that go with it. `required` is the route's
 * rule: rejecting and suspending refuse an empty reason (it is what the
 * developer fixes, and what the next operator reads), approving takes an
 * optional note. Both stop at 500 characters, as the module does.
 */
export function NoteSheet({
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
  onConfirm: (note: string) => Promise<void>;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const trimmed = note.trim();
  const valid = (!required || trimmed.length > 0) && [...trimmed].length <= NOTE_LIMIT;

  function close() {
    onOpenChange(false);
    setNote("");
    setError("");
  }

  async function confirm() {
    setSaving(true);
    setError("");
    try {
      await onConfirm(trimmed);
      close();
    } catch (err) {
      setError(describeMiniappError(err, t));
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
        maxLength={NOTE_LIMIT}
        minRows={3}
        autoResize
        value={note}
        helperText={t("miniapp.review.note_count", { count: [...trimmed].length, limit: NOTE_LIMIT })}
        onChange={(event) => setNote(event.target.value)}
      />
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
