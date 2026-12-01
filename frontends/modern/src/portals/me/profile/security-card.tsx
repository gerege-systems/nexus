"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Аюулгүй байдал» on the person's «Профайл»: every sign-in and account setting as one row — what it
// is and how it stands — and the row opens its dialog (the section that sets it). The rows' state is
// read once and again after a dialog closes.

import { useId, useCallback, useEffect, useRef, useState } from "react";
import { AtSign, ChevronRight, Fingerprint, KeyRound, Lock, Mail, ShieldCheck, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { HomeCardHead } from "@/portals/me/home/cards";
import { describeError, errorStatus } from "@/shared/api/error";
import { BoardSide, SideOrDialog } from "@/shared/board-side";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { api } from "@/shell/api";
import { LeaveSection } from "./leave-section";
import { NotificationMailSection } from "./notification-mail-section";
import { PasskeysSection } from "./passkeys-section";
import { PasswordDialog } from "./password-dialog";
import { TwoFactorSection } from "./two-factor-section";

// The shape backend/internal/workspace/profile/username.go (and migration 00122's CHECK) holds a username to.
const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;

type Part = "username" | "password" | "passkeys" | "twofactor" | "mail" | "delete";

export function SecurityCard({ username, hasPassword, onChange }: { username: string; hasPassword: boolean; onChange: () => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<Part | null>(null);
  // Username and password sign-in on this deployment (auth.username_login, off by default): without it
  // the username, password, passkey and two-factor rows have nothing to sign in with, and are not shown.
  const [password, setPassword] = useState(false);
  const [passkeys, setPasskeys] = useState<number | null>(null);
  const [twoFactor, setTwoFactor] = useState<boolean | null>(null);

  const load = useCallback(() => {
    // Passkey sign-in off on the console (auth.passkey_login): no passkey row.
    Promise.all([api.ssoConfig(), api.passkeys()]).then(
      ([sso, answer]) => {
        setPassword(sso.username_login === true && sso.local_login !== false);
        setPasskeys(sso.username_login === true && sso.passkey_login === true ? answer.passkeys.length : null);
      },
      () => setPassword(false),
    );
    api.twoFactorStatus().then(
      (answer) => setTwoFactor(answer.enabled),
      () => setTwoFactor(null),
    );
  }, []);
  useEffect(load, [load]);

  const close = () => {
    setOpen(null);
    load();
    onChange();
  };

  const signIn: [Part, React.ReactNode, TranslationKey, string][] = [
    ["username", <AtSign key="i" />, "profile.username.label", username || t("profile.username.not_set")],
    ["password", <KeyRound key="i" />, "profile.password.label", t(hasPassword ? "profile.password.is_set" : "profile.password.not_set")],
    ...(passkeys === null ? [] : [["passkeys", <Fingerprint key="i" />, "profile.passkeys.title", String(passkeys)] as const]),
    // Two-factor guards a password: without one there is nothing to add a code to.
    ...(hasPassword && twoFactor !== null
      ? [
          [
            "twofactor",
            <ShieldCheck key="i" />,
            "profile.twofactor.title",
            t(twoFactor ? "profile.twofactor.on" : "profile.twofactor.off"),
          ] as const,
        ]
      : []),
  ] as [Part, React.ReactNode, TranslationKey, string][];
  const rows: [Part, React.ReactNode, TranslationKey, string][] = [
    ...(password ? signIn : []),
    ["mail", <Mail key="i" />, "profile.mail.title", ""],
    ["delete", <Trash2 key="i" />, "profile.security.delete_row", ""],
  ] as [Part, React.ReactNode, TranslationKey, string][];
  // How protected the account is: what guards it, on or not, for the right panel.
  const guards: [string, boolean, string][] = [
    ...(password
      ? [
          [t("profile.password.label"), hasPassword, t(hasPassword ? "profile.password.is_set" : "profile.password.not_set")] as [
            string,
            boolean,
            string,
          ],
        ]
      : []),
    ...(passkeys === null ? [] : [[t("profile.passkeys.title"), passkeys > 0, String(passkeys)] as [string, boolean, string]]),
    ...(hasPassword && twoFactor !== null
      ? [
          [t("profile.twofactor.title"), twoFactor, t(twoFactor ? "profile.twofactor.on" : "profile.twofactor.off")] as [
            string,
            boolean,
            string,
          ],
        ]
      : []),
  ];
  const title = (part: Part) => [...signIn, ...rows].find((row) => row[0] === part)?.[2] ?? "profile.security.title";

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="teal" icon={<Lock />} title={t("profile.security.title")} sub={t("profile.security.sub")} />
        <ul className="m-0 list-none divide-y divide-line p-0">
          {rows.map(([part, icon, label, value]) => (
            <li key={part}>
              <button
                type="button"
                onClick={() => setOpen(part)}
                aria-current={open === part || undefined}
                className={cn(
                  "flex w-full items-center gap-3 px-5 py-3 text-left text-sm hover:bg-surface-hover [&>svg]:size-4 [&>svg]:shrink-0",
                  open === part && "bg-accent-soft/50",
                  part === "delete" ? "text-danger" : "text-foreground [&>svg:first-child]:text-subtle",
                )}
              >
                {icon}
                <span className="min-w-0 flex-1 truncate font-semibold">{t(label)}</span>
                {value ? <span className="truncate text-xs text-subtle">{value}</span> : null}
                <ChevronRight aria-hidden className="text-subtle" />
              </button>
            </li>
          ))}
        </ul>
        {open === "password" ? (
          <PasswordDialog hasPassword={hasPassword} onClose={close} onSaved={onChange} />
        ) : open ? (
          // A computer's board shows it as the right panel, beside the rows; elsewhere a dialog (shared/board-side).
          <SideOrDialog title={t(title(open))} sub={t("profile.security.title")} onClose={close}>
            {open === "username" ? (
              <UsernameForm username={username} onSaved={close} />
            ) : open === "passkeys" ? (
              <PasskeysSection />
            ) : open === "twofactor" ? (
              <TwoFactorSection />
            ) : open === "mail" ? (
              <NotificationMailSection />
            ) : (
              <LeaveSection />
            )}
          </SideOrDialog>
        ) : (
          // Nothing open: how protected the account is, each guard's state (the board's right panel).
          <BoardSide title={t("profile.security.title")} sub={t("profile.security.sub")}>
            <ul className="m-0 flex list-none flex-col gap-3 p-0 text-sm">
              {guards.map(([label, on, value]) => (
                <li key={label} className="flex items-center gap-3">
                  <span aria-hidden className={cn("size-2 flex-none rounded-full", on ? "bg-success-solid" : "bg-warning-solid")} />
                  <span className="flex-1 text-foreground">{label}</span>
                  <b className={on ? "text-success-text" : "text-warning"}>{value}</b>
                </li>
              ))}
            </ul>
            <p className="m-0 rounded-xl border border-line px-3 py-2.5 text-xs leading-relaxed text-subtle">
              {t("profile.security.side_note")}
            </p>
          </BoardSide>
        )}
      </section>
    </Card>
  );
}

/**
 * The username: the shape checked here too, so a malformed one never leaves the browser. What is wrong with the
 * name itself — its shape, or that somebody has it (409) — is the field's own error, and the field is focused;
 * anything else the server refuses is the form's alert.
 */
export function UsernameForm({ username, onSaved }: { username: string; onSaved: () => void }) {
  const { t } = useI18n();
  const id = useId();
  const [draft, setDraft] = useState(username);
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState("");
  const [failure, setFailure] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const typed = draft.trim().toLowerCase();
  const refuse = (text: string) => {
    setWrong(text);
    field.current?.focus();
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setFailure("");
    if (!USERNAME.test(typed)) return refuse(t("profile.username.invalid"));
    setBusy(true);
    setWrong("");
    try {
      await api.setUsername(typed);
      onSaved();
    } catch (err) {
      const status = errorStatus(err);
      if (status === 409) refuse(t("profile.username.taken"));
      else if (status === 400) refuse(t("profile.username.invalid"));
      else setFailure(describeError(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="grid gap-3">
      <Field data-invalid={wrong ? true : undefined}>
        <FieldLabel htmlFor={`${id}-username`}>{t("profile.username.label")}</FieldLabel>
        <Input
          id={`${id}-username`}
          aria-invalid={wrong ? true : undefined}
          aria-describedby={wrong ? `${id}-username-error` : `${id}-username-desc`}
          ref={field}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          // "username" invites the browser to fill in the saved e-mail, which this field refuses with a 400.
          autoComplete="off"
          maxLength={32}
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setWrong("");
          }}
        />
        <FieldDescription id={`${id}-username-desc`}>{t("profile.username.hint")}</FieldDescription>
        <FieldError id={`${id}-username-error`}>{wrong}</FieldError>
      </Field>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
      <Button type="submit" loading={busy} disabled={!typed || typed === username} className="justify-self-end">
        {t("base.action.save")}
      </Button>
    </form>
  );
}
