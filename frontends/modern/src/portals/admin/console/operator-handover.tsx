"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The panel a new operator's password and authenticator secret are handed
// over in, shared by the operators board and its phone layout.

import React, { useId, useState } from "react";
import dynamic from "next/dynamic";

import { cp, type CreatedOperator } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { keepTypedInput } from "@/shared/dialog";

export const ROLES = ["superadmin", "operator", "support", "auditor"] as const;

// The QR drawer is read once per new operator, so it is fetched when the
// handover dialog opens rather than riding in the roster's first chunk.
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), {
  ssr: false,
  loading: () => <Skeleton className="size-[148px]" />,
});

/**
 * The one moment these values exist.
 *
 * Nothing on the server can show the password or the secret again, so the
 * dialog says so and the enrolment is finished here, with the new operator's
 * own authenticator, before anybody walks away.
 */
export function HandoverDialog({ created, onClose }: { created: CreatedOperator; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [code, setCode] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      await cp.confirmEnrolment(created.id, code);
      setConfirmed(true);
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
      <DialogContent {...keepTypedInput()} aria-describedby={undefined} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.view.handover")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm rounded-lg bg-warning-soft border border-warning-border text-warning px-3 py-2">
            {t("cp.message.handover_once")}
          </p>

          <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)] items-start">
            <div className="rounded-lg border border-line p-3 bg-surface">
              <QRCodeSVG value={created.uri} size={148} />
            </div>
            <div className="space-y-2 min-w-0">
              <Shown label={t("cp.field.email")} value={created.email} />
              <Shown label={t("cp.field.password")} value={created.password} />
              <Shown label={t("cp.field.secret")} value={created.secret} />
            </div>
          </div>

          {confirmed ? (
            <p className="text-sm rounded-lg bg-success-soft border border-success-border text-success px-3 py-2">
              {t("cp.message.enrolled")}
            </p>
          ) : (
            <form onSubmit={confirm} className="space-y-3">
              <p className="text-sm text-muted">{t("cp.hint.confirm_enrolment")}</p>
              {failure && (
                <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
                  {failure}
                </p>
              )}
              <div className="flex items-end gap-2">
                <Field className="w-40">
                  <FieldLabel htmlFor={id} className="sr-only">
                    {t("cp.field.code")}
                  </FieldLabel>
                  <Input
                    id={id}
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={6}
                    required
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                    className="[&_input]:font-mono [&_input]:tracking-[0.4em]"
                  />
                </Field>
                <Button type="submit" loading={busy}>
                  {t("cp.action.confirm")}
                </Button>
              </div>
            </form>
          )}

          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              {t("base.action.close")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Shown({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="font-mono text-sm text-foreground break-all select-all">{value}</p>
    </div>
  );
}
