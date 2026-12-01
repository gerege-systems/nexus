"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useId, useEffect, useState } from "react";
import { Smartphone } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { api } from "@/shell/api";
import type { PendingPhone } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

// backend/internal/workspace/profile/phone.go: phoneCodeTTL; email.go: codeResendAfter.
const CODE_MINUTES = 5;
const RESEND_SECONDS = 60;

type PhoneState = Awaited<ReturnType<typeof api.profilePhone>>;
type Failure = { code?: string; body?: Record<string, unknown> } | null;

/**
 * «Утас» — the person's own number and whether a code sent to it by SMS came back. Verifying is
 * two steps: the number → the 6-digit code sent there. A deployment with no SMS gateway shows no button.
 */
export function PhoneRow() {
  const { t } = useI18n();
  const [state, setState] = useState<PhoneState | null>(null);
  const [failed, setFailed] = useState("");
  const [open, setOpen] = useState<null | { pending: PendingPhone | null }>(null);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      setState(await api.profilePhone());
      setFailed("");
    } catch (err) {
      setFailed(describeError(err, t));
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once on arrival; the dialog reloads after
  useEffect(() => {
    void load();
  }, []);

  async function remove() {
    setBusy(true);
    try {
      await api.removePhone();
      await load();
    } catch (err) {
      setFailed(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  const verified = !!state?.verified_at;
  return (
    <div className="p-4 flex flex-wrap items-center gap-3">
      <Smartphone className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
      <div className="min-w-40 flex-1">
        <p className="font-medium text-foreground">{t("profile.phone.label")}</p>
        {state && (
          <p className="text-sm break-words text-muted">
            {state.phone || t("profile.phone.not_set")}
            {state.phone && (
              <Badge tone={verified ? "success" : "warning"} className="ml-2 align-middle">
                {verified ? t("profile.email.verified") : t("profile.phone.unverified")}
              </Badge>
            )}
          </p>
        )}
        {state?.pending && (
          <p className="mt-1 text-xs text-muted">
            {t("profile.phone.pending", { phone: state.pending.phone })}{" "}
            <button type="button" className="text-accent underline" onClick={() => setOpen({ pending: state.pending })}>
              {t("profile.email.enter_code")}
            </button>
          </p>
        )}
        {state && !state.can_send && <p className="mt-1 text-xs text-muted">{t("profile.phone.unavailable")}</p>}
        {failed && (
          <Alert variant="danger" live className="mt-2">
            {failed}
          </Alert>
        )}
      </div>
      {state?.phone && (
        <Button variant="ghost" loading={busy} onClick={() => void remove()}>
          {t("profile.phone.remove")}
        </Button>
      )}
      {state?.can_send && (
        <Button variant={verified ? "outline" : "primary"} onClick={() => setOpen({ pending: null })}>
          {verified ? t("profile.email.change") : t("profile.phone.verify")}
        </Button>
      )}
      {open && (
        <PhoneDialog
          initial={verified ? "" : (state?.phone ?? "")}
          pending={open.pending}
          onClose={() => {
            setOpen(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function PhoneDialog({ initial, pending: resumed, onClose }: { initial: string; pending: PendingPhone | null; onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [phone, setPhone] = useState(resumed?.phone ?? initial);
  const [pending, setPending] = useState<PendingPhone | null>(resumed);
  const [code, setCode] = useState("");
  const [done, setDone] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // A resumed code is not known to be recent, so it may be sent again at once.
  const [sentAt, setSentAt] = useState(() => (resumed ? 0 : Date.now()));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!pending || done) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [pending, done]);
  const waitSeconds = Math.min(RESEND_SECONDS, Math.max(0, Math.ceil((sentAt + RESEND_SECONDS * 1000 - now) / 1000)));

  function explain(err: unknown): string {
    const f = err as Failure;
    switch (f?.code) {
      case "phone_invalid":
        return t("profile.phone.invalid");
      case "phone_verified":
        return t("profile.phone.already");
      case "sms_unavailable":
        return t("profile.phone.unavailable");
      case "sms_failed":
      case "sms_rejected":
        return t("profile.phone.sms_failed");
      case "code_wrong":
        return t("profile.email.code_wrong", { left: String(f.body?.attempts_left ?? "") });
      case "code_spent":
        return t("profile.email.code_spent");
      case "rate_limited":
        return t("profile.email.rate_limited", { seconds: String(f.body?.retry_after ?? RESEND_SECONDS) });
      default:
        return describeError(err, t);
    }
  }

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const next = await api.startPhone(phone);
      setPending(next);
      setPhone(next.phone);
      setCode(next.mock_code ?? "");
      setSentAt(Date.now());
    } catch (err) {
      setFailure(explain(err));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent) {
    event.preventDefault();
    if (!pending) return;
    setBusy(true);
    setFailure("");
    try {
      setDone((await api.confirmPhone(pending.id, code.trim())).phone);
    } catch (err) {
      setFailure(explain(err));
      if ((err as Failure)?.code === "code_spent") {
        setPending(null);
        setCode("");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} showClose={false} aria-describedby={undefined}>
        <div className="p-5 space-y-4">
          <DialogHeader>
            <DialogTitle>{t("profile.phone.title")}</DialogTitle>
          </DialogHeader>
          {failure && (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          )}
          {done ? (
            <>
              <Alert variant="success" live>
                {t("profile.phone.done", { phone: done })}
              </Alert>
              <div className="flex justify-end">
                <Button variant="outline" onClick={onClose}>
                  {t("base.action.close")}
                </Button>
              </div>
            </>
          ) : pending ? (
            <form onSubmit={confirm} className="space-y-4">
              <p className="text-sm text-muted">{t("profile.phone.code_sent", { phone: pending.phone, minutes: String(CODE_MINUTES) })}</p>
              <Field>
                <FieldLabel htmlFor={`${id}-code`}>{t("profile.email.code_label")}</FieldLabel>
                <Input
                  id={`${id}-code`}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  autoFocus
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
                />
              </Field>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" onClick={() => setPending(null)}>
                    {t("profile.phone.other_number")}
                  </Button>
                  <Button type="button" variant="ghost" disabled={waitSeconds > 0 || busy} onClick={() => void send()}>
                    {waitSeconds > 0 ? t("profile.email.resend_in", { seconds: String(waitSeconds) }) : t("profile.email.resend")}
                  </Button>
                </div>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={onClose}>
                    {t("base.action.cancel")}
                  </Button>
                  <Button type="submit" loading={busy} disabled={code.length !== 6}>
                    {t("profile.email.confirm")}
                  </Button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={send} className="space-y-4">
              <Field>
                <FieldLabel htmlFor={`${id}-phone`}>{t("profile.phone.number_label")}</FieldLabel>
                <Input
                  id={`${id}-phone`}
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  maxLength={20}
                  required
                  autoFocus
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={onClose}>
                  {t("base.action.cancel")}
                </Button>
                <Button type="submit" loading={busy} disabled={!phone.trim()}>
                  {t("profile.email.send_code")}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
