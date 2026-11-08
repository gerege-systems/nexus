"use client";

/**
 * «Аюулгүй байдал» of the person's settings (/board/settings/security), drawn by the board (the
 * layout of contract.mn's settings): a label, the value or the field, and the act beside it. The
 * acts are the core's own API calls, with its checks: the username's shape and the 409 for a taken
 * one, the password dialog that asks for the current one,  the confirmation before anything is deleted. Two-factor, a QR and its recovery codes,
 * stays the core's section in the board's card.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Trash2, Undo2 } from "lucide-react";
import { Alert, ConfirmationDialog, cn } from "@gerege-systems/ui";

import { PasswordDialog } from "@/features/profile/password-dialog";
import { ProfileCardLook } from "@/features/profile/profile-card";
import { TwoFactorSection } from "@/features/profile/two-factor-section";
import type { Profile } from "@/features/profile/types";
import { describeError, errorStatus } from "@/shared/api/error";
import { formatDay } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { Kpi, Kpis } from "./report";

const USERNAME = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const card = "flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-surface p-[22px]";
const value = "flex h-[52px] min-w-0 flex-1 items-center truncate rounded-[10px] bg-surface-hover px-3.5 text-[15px] font-semibold";
const input =
  "h-[52px] min-w-0 flex-1 rounded-[10px] border border-line bg-surface px-3.5 text-[15px] font-semibold outline-none placeholder:font-medium placeholder:text-subtle focus-visible:border-[var(--board)] focus-visible:ring-2 focus-visible:ring-ring/30";
const button =
  "flex h-[52px] shrink-0 items-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-[14px] font-bold text-foreground hover:bg-surface-hover disabled:opacity-50 [&>svg]:size-4";
const danger =
  "flex h-[52px] shrink-0 items-center gap-2 rounded-[10px] bg-danger px-4 text-[14px] font-bold text-on-accent [&>svg]:size-4";

type Founded = Awaited<ReturnType<typeof api.foundedOrganisations>>["organisations"][number];
type Note = { tone: "success" | "danger"; text: string } | null;

function Card({ title, lede, children }: { title: string; lede?: string; children: React.ReactNode }) {
  return (
    <section className={card}>
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-[17px] font-extrabold">{title}</h2>
        {lede ? <p className="m-0 text-[13px] leading-normal text-subtle">{lede}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[13.5px] font-bold">{label}</span>
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      {hint ? <small className="text-[12.5px] text-subtle">{hint}</small> : null}
    </div>
  );
}

function Said({ note }: { note: Note }) {
  return note ? (
    <Alert variant={note.tone} live>
      {note.text}
    </Alert>
  ) : null;
}

export function BoardSecurity() {
  const { t } = useI18n();
  const [profile, setProfile] = useState<Profile | null>(null);
  useEffect(() => {
    api.profile().then(
      (p) => setProfile(p as Profile),
      () => {},
    );
  }, []);
  const eid = profile?.identities.some((i) => i.kind === "eid");

  return (
    <div className="flex flex-col gap-4">
      <h1 className="m-0 pb-1 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.me.settings.security")}</h1>
      <Kpis>
        <Kpi
          label={t("board.security.password")}
          value={profile ? t(profile.has_password ? "board.security.set" : "board.security.unset") : null}
        />
        <Kpi label={t("profile.username.label")} value={profile ? profile.username || t("board.security.unset") : null} />
        <Kpi label={t("board.me.devices")} value={profile?.active_sessions ?? null} note={t("board.me.devices_note")} />
        <Kpi label={t("board.me.eid")} value={profile ? t(eid ? "board.me.eid_on" : "board.me.eid_off") : null} />
      </Kpis>
      {profile ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <SignIn profile={profile} onChange={(next) => setProfile((p) => (p ? { ...p, ...next } : p))} />
          {profile.has_password ? (
            <ProfileCardLook.Provider value="board">
              <TwoFactorSection />
            </ProfileCardLook.Provider>
          ) : null}
          <Leave />
        </div>
      ) : null}
    </div>
  );
}

function SignIn({ profile, onChange }: { profile: Profile; onChange: (next: Partial<Profile>) => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(profile.username ?? "");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note>(null);
  const [password, setPassword] = useState(false);
  const typed = draft.trim().toLowerCase();
  const email = profile.email.endsWith("identity.invalid") ? "" : profile.email;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!USERNAME.test(typed)) return setNote({ tone: "danger", text: t("profile.username.invalid") });
    setBusy(true);
    setNote(null);
    try {
      const res = await api.setUsername(typed);
      setDraft(res.username);
      onChange({ username: res.username });
      setNote({ tone: "success", text: t("profile.username.saved") });
    } catch (err) {
      const status = errorStatus(err);
      setNote({
        tone: "danger",
        text: status === 409 ? t("profile.username.taken") : status === 400 ? t("profile.username.invalid") : describeError(err, t),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t("profile.credentials.title")} lede={t("profile.credentials.lede")}>
      <Row label={t("base.field.email")}>
        <span className={cn(value, !email && "font-medium text-subtle")}>{email || t("board.profile.none")}</span>
        <Link href="/board/settings/verify" className={button}>
          {t("board.profile.verify")}
        </Link>
      </Row>
      <form onSubmit={save}>
        <Row label={t("profile.username.label")} hint={t("profile.username.hint")}>
          <input
            className={input}
            value={draft}
            placeholder={t("profile.username.not_set")}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            autoComplete="off"
            maxLength={32}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className={button} disabled={busy || !typed || typed === profile.username}>
            {t("base.action.save")}
          </button>
        </Row>
      </form>
      <Said note={note} />
      <Row label={t("profile.password.label")}>
        <span className={value}>{t(profile.has_password ? "profile.password.is_set" : "profile.password.not_set")}</span>
        <button type="button" className={button} onClick={() => setPassword(true)}>
          {t(profile.has_password ? "profile.security.change_password" : "profile.password.set_title")}
        </button>
      </Row>
      {password ? (
        <PasswordDialog
          hasPassword={!!profile.has_password}
          onClose={() => setPassword(false)}
          onSaved={() => onChange({ has_password: true })}
        />
      ) : null}
    </Card>
  );
}

function Leave() {
  const { t } = useI18n();
  const [orgs, setOrgs] = useState<Founded[]>([]);
  const [deleting, setDeleting] = useState<Founded | "account" | null>(null);
  const [failed, setFailed] = useState("");
  const load = useCallback(() => {
    api.foundedOrganisations().then(
      (r) => setOrgs(r.organisations || []),
      () => setOrgs([]),
    );
  }, []);
  useEffect(load, [load]);

  const restore = async (org: Founded) => {
    setFailed("");
    try {
      await api.restoreFoundedOrganisation(org.id);
      load();
    } catch (error) {
      setFailed(describeError(error, t));
    }
  };
  const confirm = async () => {
    if (deleting === "account") {
      await api.deleteMyAccount();
      window.location.assign("/");
      return;
    }
    if (deleting) await api.deleteFoundedOrganisation(deleting.id);
    setDeleting(null);
    load();
  };

  return (
    <Card title={t("me.view.leave_title")}>
      {orgs.map((org) => (
        <Row
          key={org.id}
          label={org.name}
          hint={org.deletion_scheduled_at ? t("me.message.deletion_on", { date: formatDay(org.deletion_scheduled_at) }) : undefined}
        >
          <span className={value}>{org.slug}</span>
          {org.deletion_scheduled_at ? (
            org.restorable ? (
              <button type="button" className={button} onClick={() => void restore(org)}>
                <Undo2 aria-hidden />
                {t("me.action.restore_organisation")}
              </button>
            ) : null
          ) : (
            <button type="button" className={button} onClick={() => setDeleting(org)}>
              <Trash2 aria-hidden />
              {t("me.action.delete_organisation")}
            </button>
          )}
        </Row>
      ))}
      <Row label={t("me.action.delete_account")} hint={t("me.message.delete_account_note")}>
        <button type="button" className={danger} onClick={() => setDeleting("account")}>
          <Trash2 aria-hidden />
          {t("me.action.delete_account")}
        </button>
      </Row>
      {failed ? <Said note={{ tone: "danger", text: failed }} /> : null}
      {deleting ? (
        <ConfirmationDialog
          open
          title={deleting === "account" ? t("me.action.delete_account") : `${t("me.action.delete_organisation")}: ${deleting.name}`}
          description={t(deleting === "account" ? "me.message.delete_account_confirm" : "me.message.delete_organisation_confirm")}
          confirmLabel={t("base.action.delete")}
          cancelLabel={t("base.action.cancel")}
          confirmVariant="destructive"
          onOpenChange={(open) => !open && setDeleting(null)}
          onConfirm={confirm}
          formatError={(error) => describeError(error, t)}
        />
      ) : null}
    </Card>
  );
}
