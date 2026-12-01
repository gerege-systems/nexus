"use client";

/**
 * The operator's own account: who they are to this console, and the two
 * things only they can change — the password, and whether their e-ID opens the
 * console. These used to be buttons on the operators roster, where they sat
 * beside actions taken on other people; a person's own settings are their own
 * screen: the console dashboard (app/cp/profile).
 */

import React, { useCallback, useEffect, useId, useState } from "react";
import { Activity, Check, Fingerprint, KeyRound, Pencil, X } from "lucide-react";

import { useAction } from "@/portals/admin/console/action";
import { useConsole } from "@/portals/admin/console/console";
import EIDLogin from "@/features/auth/eid-login";
import { initialsOf } from "@/shell/account-menu";
import { cp, type MyActivity } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { keepTypedInput } from "@/shared/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

export default function ProfileAccount() {
  const { t } = useI18n();
  const action = useAction();
  const [data, setData] = useState<MyActivity | null>(null);
  const [failure, setFailure] = useState("");
  const [changing, setChanging] = useState(false);
  const [linking, setLinking] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await cp.myActivity());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure) {
    return (
      <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
        {failure}
      </p>
    );
  }
  if (!data) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Spinner size="md" decorative />
        {t("base.message.loading")}
      </p>
    );
  }

  const { account } = data;
  const eidLinked = account.eid_linked;

  // One card says who: the initials, the name (edited in place), the address,
  // and the facts about the account as chips, with the week's count beside
  // them. Security is two tiles under it — what each is, its state, its button.
  const chip = "rounded-full bg-background-muted px-2.5 py-1 text-xs font-semibold text-foreground-muted";
  const unlink = () =>
    action.run({
      title: t("cp.action.unlink_eid"),
      detail: t("cp.eid.unlink_detail"),
      danger: true,
      perform: () => cp.unlinkEID(),
      onDone: () => setData((current) => current && { ...current, account: { ...current.account, eid_linked: false } }),
    });
  return (
    <div className="space-y-4">
      <section
        aria-label={t("cp.group.account")}
        className="flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-card px-6 py-5"
      >
        <span aria-hidden className="initials grid size-16 shrink-0 place-items-center text-xl">
          {initialsOf(account.name || account.email)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-xl font-bold tracking-tight [&_span.font-medium]:font-bold">
            <NameField name={account.name} onSaved={load} />
          </div>
          <p className="mt-0.5 truncate font-mono text-sm text-subtle">{account.email}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="subtle" tone="accent">
              {t(`cp.role.${account.role}` as "cp.role.operator")}
            </Badge>
            <Badge variant="subtle" tone={eidLinked ? "success" : "neutral"} dot>
              e-ID · {eidLinked ? t("cp.profile.eid_linked") : t("cp.profile.eid_not_linked")}
            </Badge>
            <span className={chip}>
              {t("cp.field.created_at")}: {formatMoment(account.created_at)}
            </span>
            <span className={chip}>
              {t("cp.profile.last_login")}: {account.last_login_at ? formatMoment(account.last_login_at) : "—"}
            </span>
          </div>
        </div>
        <div className="flex min-w-36 flex-col items-end gap-1 rounded-xl bg-accent-soft px-5 py-3 text-accent-subtle-foreground max-sm:w-full max-sm:items-start">
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            <Activity className="size-3.5" aria-hidden />
            {t("cp.profile.actions_7d")}
          </span>
          <span className="text-3xl font-bold tabular-nums">{data.actions_last_7_days}</span>
        </div>
      </section>

      <section aria-label={t("cp.profile.security")} className="grid gap-4 md:grid-cols-2">
        <SecurityTile
          icon={<KeyRound />}
          title={t("cp.action.change_password")}
          hint={t("cp.profile.password_hint")}
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => setChanging(true)}>
              {t("cp.action.change_password")}
            </Button>
          }
        />
        <SecurityTile
          icon={<Fingerprint />}
          title={t("cp.profile.eid")}
          state={
            <Badge variant="subtle" tone={eidLinked ? "success" : "neutral"} dot>
              {eidLinked ? t("cp.profile.eid_linked") : t("cp.profile.eid_not_linked")}
            </Badge>
          }
          hint={t("cp.profile.eid_hint")}
          action={
            <Button
              type="button"
              variant={eidLinked ? "outline" : "primary"}
              size="sm"
              onClick={() => (eidLinked ? unlink() : setLinking(true))}
            >
              {t(eidLinked ? "cp.action.unlink_eid" : "cp.action.link_eid")}
            </Button>
          }
        />
      </section>

      {changing && <PasswordDialog onClose={() => setChanging(false)} />}
      {linking && (
        <LinkEIDDialog
          onClose={() => setLinking(false)}
          onLinked={() => {
            setLinking(false);
            setData((current) => current && { ...current, account: { ...current.account, eid_linked: true } });
          }}
        />
      )}
      {action.dialog}
    </div>
  );
}

function SecurityTile({
  icon,
  title,
  state,
  hint,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  state?: React.ReactNode;
  hint: string;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-5">
          {icon}
        </span>
        <h3 className="min-w-0 flex-1 truncate text-[15px] font-bold text-foreground">{title}</h3>
        {state}
      </div>
      <p className="text-sm text-subtle">{hint}</p>
      <div className="mt-auto">{action}</div>
    </div>
  );
}

/** Linking goes straight to the e-ID QR code. */
function LinkEIDDialog({ onClose, onLinked }: { onClose: () => void; onLinked: () => void }) {
  const { t } = useI18n();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent {...keepTypedInput()} className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("cp.action.link_eid")}</DialogTitle>
          <DialogDescription>{t("cp.eid.link_hint")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <EIDLogin
            variant="signin"
            compact
            flow={{
              kind: "cp-link",
              start: (phone) => cp.eidStart(phone),
              qr: (sessionID, signal) => cp.eidQR(sessionID, signal),
              finish: (sessionID, signal) => cp.linkEID(sessionID, signal),
              approve: (sessionID) => cp.eidApproveMock(sessionID),
            }}
            onLinked={onLinked}
          />
          <div className="flex justify-end">
            <Button variant="outline" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PasswordDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [failure, setFailure] = useState("");
  // A repeat that differs is the repeat field's own error (FieldError:
  // aria-invalid, aria-describedby and the words under it), not the form's.
  const [differs, setDiffers] = useState(false);
  const differ = differs ? t("cp.message.passwords_differ") : undefined;
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setFailure("");
    if (next !== again) {
      setDiffers(true);
      return;
    }
    setBusy(true);
    try {
      await cp.changePassword(current, next);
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
      <DialogContent {...keepTypedInput()} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("cp.action.change_password")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          {failure && (
            <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
              {failure}
            </p>
          )}
          {[
            { key: "current", label: t("cp.field.current_password"), value: current, set: setCurrent, autoComplete: "current-password" },
            { key: "next", label: t("cp.field.new_password"), value: next, set: setNext, autoComplete: "new-password" },
            {
              key: "again",
              label: t("cp.field.repeat_password"),
              value: again,
              set: setAgain,
              autoComplete: "new-password",
              error: differ,
            },
          ].map((field) => (
            <Field key={field.key} data-invalid={field.error ? true : undefined}>
              <FieldLabel htmlFor={`${id}-${field.key}`}>{field.label}</FieldLabel>
              <Input
                id={`${id}-${field.key}`}
                type="password"
                required
                autoComplete={field.autoComplete}
                value={field.value}
                aria-invalid={field.error ? true : undefined}
                aria-describedby={field.error ? `${id}-${field.key}-error` : undefined}
                onChange={(event) => {
                  field.set(event.target.value);
                  setDiffers(false);
                }}
              />
              <FieldError id={`${id}-${field.key}-error`}>{field.error}</FieldError>
            </Field>
          ))}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              {t("cp.action.cancel")}
            </Button>
            <Button type="submit" loading={busy}>
              {t("base.action.save")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** The operator's own name, changed in place. */
function NameField({ name, onSaved }: { name: string; onSaved: () => Promise<void> }) {
  const { t } = useI18n();
  const { reloadOperator } = useConsole();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState("");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!value.trim() || value.trim() === name) {
      setEditing(false);
      return;
    }
    setSaving(true);
    try {
      await cp.changeName(value.trim());
      setEditing(false);
      setFailure("");
      // The header shows the name too: both are read again.
      await Promise.all([onSaved(), reloadOperator?.()]);
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setSaving(false);
    }
  }

  if (!editing) {
    return (
      <span className="inline-flex items-center gap-2">
        <span className="font-medium text-foreground">{name}</span>
        <button
          type="button"
          onClick={() => {
            setValue(name);
            setEditing(true);
          }}
          aria-label={t("cp.action.change_name")}
          className="rounded-md p-1 text-muted hover:bg-surface-hover hover:text-foreground"
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
      </span>
    );
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-1">
      <span className="flex items-center gap-1.5">
        <Input
          aria-label={t("cp.field.name")}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          maxLength={120}
          autoFocus
          className="h-8"
        />
        <button
          type="submit"
          disabled={saving}
          aria-label={t("cp.action.save")}
          className="rounded-md p-1.5 text-accent hover:bg-surface-hover"
        >
          <Check className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          aria-label={t("cp.action.cancel")}
          className="rounded-md p-1.5 text-muted hover:bg-surface-hover"
        >
          <X className="w-4 h-4" />
        </button>
      </span>
      {failure && (
        <span role="alert" className="text-xs text-danger">
          {failure}
        </span>
      )}
    </form>
  );
}
