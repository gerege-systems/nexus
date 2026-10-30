"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { UserCog } from "lucide-react";

import { Alert, Button, Card, Input, Select, SelectContent, SelectItem, SelectTrigger, Skeleton } from "@gerege-systems/ui";
import { HomeCardHead } from "@/features/home/cards";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { intlChoices } from "@/shared/intl-choices";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { CredentialsSection } from "./credentials-section";
import { LeaveSection } from "./leave-section";
import { PasskeysSection } from "./passkeys-section";
import { NotificationMailSection } from "./notification-mail-section";
import { TwoFactorSection } from "./two-factor-section";
import type { Profile } from "./types";
import { AccountSettingsPhone } from "./settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

// The interface's two languages (CLAUDE.md); what e-mails and notifications are written in.
const LOCALES = [
  { code: "mn", label: "Монгол" },
  { code: "en", label: "English" },
];

type Preferences = Awaited<ReturnType<typeof api.getPreferences>>;

/**
 * The person's account, everything they may set about themselves in one tab:
 * their preferences (GET/PUT /profile/preferences), how they sign in, and
 * leaving. The profile — who they are, their eID record — stays on the home's
 * «Профайл».
 */
export function AccountSettings() {
  // The full record, as the home reads it (features/home/use-person-home).
  const profile = useResource(async () => (await api.profile()) as Profile, { initial: null as Profile | null });
  const phone = usePhone();
  if (!profile.data) return <Skeleton variant="card" className="h-64" />;
  if (phone)
    return <AccountSettingsPhone profile={profile.data} onChange={(next) => profile.setData((p) => (p ? { ...p, ...next } : p))} />;
  const { username, has_password: hasPassword } = profile.data;
  return (
    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <PreferencesSection />
      <CredentialsSection
        username={username ?? ""}
        hasPassword={!!hasPassword}
        onChange={(next) => profile.setData((p) => (p ? { ...p, ...next } : p))}
      />
      <PasskeysSection />
      {hasPassword && <TwoFactorSection />}
      <NotificationMailSection />
      <LeaveSection />
    </div>
  );
}

export function PreferencesSection() {
  const { t } = useI18n();
  const saved = useResource(() => api.getPreferences(), { initial: null as Preferences | null });
  const [draft, setDraft] = useState<Partial<Preferences>>({});
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "danger"; text: string } | null>(null);
  if (!saved.data) return <Skeleton variant="card" className="h-64" />;
  const value = (key: "name" | "phone" | "locale" | "timezone") => draft[key] ?? saved.data?.[key] ?? "";
  const changed = Object.keys(draft).length > 0;

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      await api.updatePreferences(draft);
      saved.setData((p) => (p ? { ...p, ...draft } : p));
      setDraft({});
      setMessage({ tone: "success", text: t("web.settings.prefs.saved") });
    } catch (err) {
      setMessage({ tone: "danger", text: describeError(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card asChild padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
      <section>
        <HomeCardHead tone="blue" icon={<UserCog />} title={t("web.settings.prefs.title")} sub={t("web.settings.prefs.sub")} />
        <form onSubmit={save} className="grid gap-3 p-4">
          <Input label={t("base.field.name")} value={value("name")} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <Input
            label={t("base.field.phone")}
            type="tel"
            value={value("phone")}
            onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
          />
          <fieldset className="grid gap-1.5">
            <legend className="mb-1.5 text-sm font-medium text-foreground">{t("base.field.language")}</legend>
            <div className="flex gap-1 rounded-full border border-line p-1">
              {LOCALES.map((locale) => (
                <button
                  key={locale.code}
                  type="button"
                  aria-pressed={value("locale") === locale.code}
                  onClick={() => setDraft({ ...draft, locale: locale.code })}
                  className={
                    value("locale") === locale.code
                      ? "h-9 flex-1 rounded-full bg-accent-soft text-sm font-semibold text-accent-subtle-foreground"
                      : "h-9 flex-1 rounded-full text-sm font-semibold text-muted"
                  }
                >
                  {locale.label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-foreground">
            {t("web.settings.prefs.timezone")}
            <Select value={value("timezone")} onValueChange={(timezone) => setDraft({ ...draft, timezone })}>
              <SelectTrigger aria-label={t("web.settings.prefs.timezone")} />
              <SelectContent className="max-h-72">
                {intlChoices("timezone", value("timezone")).map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>
          {message ? (
            <Alert variant={message.tone} live>
              {message.text}
            </Alert>
          ) : null}
          <Button type="submit" className="justify-self-start" loading={busy} disabled={!changed}>
            {t("base.action.save")}
          </Button>
        </form>
      </section>
    </Card>
  );
}
