"use client";

import { useId, useEffect, useState } from "react";
import { Mail } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { api } from "@/shell/api";
import type { PendingEmailChange } from "@/shared/api/client";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

// backend/internal/workspace/profile/email.go: codeTTL and codeResendAfter.
const CODE_MINUTES = 10;
const RESEND_SECONDS = 60;

type EmailState = Awaited<ReturnType<typeof api.profileEmail>>;
type Failure = { code?: string; body?: Record<string, unknown> } | null;

/**
 * «И-мэйл» — профайлын нэвтрэх мэдээллийн эхний мөр. Хаяг нь платформын
 * зохиосон (e-ID, SSO) бол «И-мэйл тохируулаагүй [Нэмэх]», бодит бол хаяг ба
 * [Солих]. Солих нь хоёр алхам: шинэ хаяг → тэнд илгээсэн 6 оронтой код.
 * Суулгац и-мэйл илгээж чадахгүй бол товч гарахгүй.
 */
export function EmailRow({ onChange }: { onChange: (email: string) => void }) {
  const { t } = useI18n();
  const [state, setState] = useState<EmailState | null>(null);
  const [failed, setFailed] = useState("");
  const [open, setOpen] = useState<null | { pending: PendingEmailChange | null; verify?: boolean }>(null);

  async function load() {
    try {
      setState(await api.profileEmail());
      setFailed("");
    } catch (err) {
      setFailed(describeError(err, t));
    }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- once on arrival; the dialog reloads after
  useEffect(() => {
    void load();
  }, []);

  const hasAddress = !!state?.email;
  return (
    <div className="p-4 flex flex-wrap items-center gap-3">
      <Mail className="w-5 h-5 text-muted shrink-0" aria-hidden="true" />
      <div className="min-w-40 flex-1">
        <p className="font-medium text-foreground">{t("profile.email.label")}</p>
        {state && (
          <p className="text-sm break-words text-muted">
            {hasAddress ? state.email : t("profile.email.not_set")}
            {hasAddress && state.verified && (
              <Badge tone="success" className="ml-2 align-middle">
                {t("profile.email.verified")}
              </Badge>
            )}
          </p>
        )}
        {state?.pending && (
          <p className="mt-1 text-xs text-muted">
            {t("profile.email.pending", { email: state.pending.email })}{" "}
            <button type="button" className="text-accent underline" onClick={() => setOpen({ pending: state.pending })}>
              {t("profile.email.enter_code")}
            </button>
          </p>
        )}
        {state && !state.can_change && (
          <p className="mt-1 text-xs text-muted">
            {state.blocked === "eid_address_link" ? t("profile.email.eid_link") : t("profile.email.unavailable")}
          </p>
        )}
        {failed && (
          <Alert variant="danger" live className="mt-2">
            {failed}
          </Alert>
        )}
      </div>
      {state?.can_change && hasAddress && !state.verified && (
        <Button onClick={() => setOpen({ pending: null, verify: true })}>{t("profile.email.verify")}</Button>
      )}
      {state?.can_change && (
        <Button variant="outline" onClick={() => setOpen({ pending: null })}>
          {hasAddress ? t("profile.email.change") : t("profile.email.add")}
        </Button>
      )}
      {open && (
        <EmailDialog
          adding={!hasAddress}
          verify={open.verify ? state?.email : undefined}
          pending={open.pending}
          onClose={() => {
            setOpen(null);
            void load();
          }}
          onChanged={(email) => {
            onChange(email);
            void load();
          }}
        />
      )}
    </div>
  );
}

function EmailDialog({
  adding,
  verify,
  pending: resumed,
  onClose,
  onChanged,
}: {
  adding: boolean;
  /** The account's own address, to be proven rather than changed. */
  verify?: string;
  pending: PendingEmailChange | null;
  onClose: () => void;
  onChanged: (email: string) => void;
}) {
  const { t } = useI18n();
  const id = useId();
  const [address, setAddress] = useState(resumed?.email ?? verify ?? "");
  const [pending, setPending] = useState<PendingEmailChange | null>(resumed);
  const [code, setCode] = useState("");
  const [done, setDone] = useState<{ email: string; verified: boolean } | null>(null);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // When the last code left, for the "send again" countdown. A resumed change
  // is not known to be recent, so it may be sent again at once.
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
    const seconds = String(f?.body?.retry_after ?? RESEND_SECONDS);
    switch (f?.code) {
      case "email_invalid":
        return t("profile.email.invalid");
      case "email_unchanged":
        return t("profile.email.unchanged");
      case "email_taken":
        return t("profile.email.taken");
      case "code_wrong":
        return t("profile.email.code_wrong", { left: String(f.body?.attempts_left ?? "") });
      case "code_spent":
        return t("profile.email.code_spent");
      case "rate_limited":
        return t("profile.email.rate_limited", { seconds });
      case "mail_failed":
        return t("profile.email.mail_failed");
      case "mail_unavailable":
        return t("profile.email.unavailable");
      case "eid_address_link":
        return t("profile.email.eid_link");
      case "workspace_required":
        return t("profile.email.workspace_required");
      // The shell's sign-in sheet answers this one first and sends the
      // request again; it reaches here only when the person closed the sheet.
      case "fresh_sign_in_required":
        return t("profile.email.fresh_sign_in_required");
      default:
        return describeError(err, t);
    }
  }

  async function send(event?: React.FormEvent) {
    event?.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const next = await api.startEmailChange(address);
      setPending(next);
      setAddress(next.email);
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
      const res = await api.confirmEmailChange(pending.id, code.trim());
      setDone({ email: res.email, verified: res.status === "verified" });
      onChanged(res.email);
    } catch (err) {
      const f = err as Failure;
      setFailure(explain(err));
      // A taken address or a spent code is settled: back to choosing one.
      if (f?.code === "email_taken" || f?.code === "code_spent") {
        setPending(null);
        setCode("");
      }
    } finally {
      setBusy(false);
    }
  }

  const title = verify ? t("profile.email.verify_title") : adding ? t("profile.email.title_add") : t("profile.email.title_change");
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} showClose={false} aria-describedby={undefined}>
        {done ? (
          <div className="p-5 space-y-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <Alert variant="success" live>
              {done.verified ? t("profile.email.verified_done", { email: done.email }) : t("profile.email.changed", { email: done.email })}
            </Alert>
            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                {t("base.action.close")}
              </Button>
            </div>
          </div>
        ) : pending ? (
          <form onSubmit={confirm} className="p-5 space-y-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted">{t("profile.email.code_sent", { email: pending.email, minutes: String(CODE_MINUTES) })}</p>
            {failure && (
              <Alert variant="danger" live>
                {failure}
              </Alert>
            )}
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
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setPending(null);
                    setFailure("");
                  }}
                >
                  {t("profile.email.other_address")}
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
          <form onSubmit={send} className="p-5 space-y-4">
            <DialogHeader>
              <DialogTitle>{title}</DialogTitle>
            </DialogHeader>
            {failure && (
              <Alert variant="danger" live>
                {failure}
              </Alert>
            )}
            <Field>
              <FieldLabel htmlFor={`${id}-email`}>{t("profile.email.new_label")}</FieldLabel>
              <Input
                id={`${id}-email`}
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={320}
                required
                autoFocus
                value={address}
                onChange={(event) => setAddress(event.target.value)}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={onClose}>
                {t("base.action.cancel")}
              </Button>
              <Button type="submit" loading={busy} disabled={!address.trim()}>
                {t("profile.email.send_code")}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
