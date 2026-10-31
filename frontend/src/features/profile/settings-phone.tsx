"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's Тохиргоо on a phone (usePhone), in the 2026-10 mobile
// prototype's settings shape: groups of rows that say what is set, each
// opening the section that changes it in place behind a way back
// (shared/phone-bar), then signing out. The sections are the board's own
// (features/profile/account-settings and its neighbours).

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneBack } from "@/shared/phone-bar";
import { PhonePageHead, PhoneSettingsGroup } from "@/shared/phone-ui";
import { api } from "@/shell/api";
import { signOut } from "@/shell/sign-out";
import { useOptionalTheme } from "@/shell/theme";
import { PreferencesSection } from "./account-settings";
import { CredentialsSection } from "./credentials-section";
import { LeaveSection } from "./leave-section";
import { NotificationMailSection } from "./notification-mail-section";
import { PasskeysSection } from "./passkeys-section";
import { TwoFactorSection } from "./two-factor-section";
import type { Profile } from "./types";

type Part = "prefs" | "mail" | "credentials" | "passkeys" | "twofactor" | "leave";
const TITLES: Record<Part, TranslationKey> = {
  prefs: "web.settings.prefs.title",
  mail: "profile.mail.title",
  credentials: "profile.credentials.title",
  passkeys: "profile.passkeys.title",
  twofactor: "profile.twofactor.title",
  leave: "me.view.leave_title",
};

export function AccountSettingsPhone({
  profile,
  onChange,
}: {
  profile: Profile;
  onChange: (next: { username?: string; has_password?: boolean }) => void;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const theme = useOptionalTheme();
  const [open, setOpen] = useState<Part | null>(null);
  const prefs = useResource(() => api.getPreferences(), { initial: null as Awaited<ReturnType<typeof api.getPreferences>> | null });
  const more = "›";

  // Its own column: the settings layout around it is not the frame's.
  if (open)
    return (
      <div className="flex flex-col gap-4">
        <PhoneBack
          label={t("web.menu.settings")}
          title={t(TITLES[open])}
          onClick={() => {
            setOpen(null);
            void prefs.reload();
          }}
        />
        {open === "prefs" ? <PreferencesSection /> : null}
        {open === "mail" ? <NotificationMailSection /> : null}
        {open === "credentials" ? (
          <CredentialsSection username={profile.username ?? ""} hasPassword={!!profile.has_password} onChange={onChange} />
        ) : null}
        {open === "passkeys" ? <PasskeysSection /> : null}
        {open === "twofactor" ? <TwoFactorSection /> : null}
        {open === "leave" ? <LeaveSection /> : null}
      </div>
    );

  const p = prefs.data;
  const dark = theme?.mode === "dark";
  const toPrefs = () => setOpen("prefs");
  return (
    <div className="flex flex-col gap-4">
      <PhonePageHead title={t("web.menu.settings")} sub={[profile.name, profile.email].filter(Boolean).join(" · ")} />
      <PhoneSettingsGroup
        title={t("web.settings.prefs.title")}
        rows={[
          {
            label: t("base.field.name"),
            value: p?.name || t("core.dashboard.fact.none"),
            valueTone: p?.name ? undefined : "empty",
            onClick: toPrefs,
          },
          {
            label: t("base.field.phone"),
            value: p?.phone || t("core.dashboard.fact.none"),
            valueTone: p?.phone ? undefined : "empty",
            onClick: toPrefs,
          },
          { label: t("base.field.language"), value: p?.locale === "en" ? "English" : "Монгол", onClick: toPrefs },
          { label: t("web.settings.prefs.timezone"), value: p?.timezone || "Asia/Ulaanbaatar", onClick: toPrefs },
          { label: t("profile.mail.title"), value: more, onClick: () => setOpen("mail") },
        ]}
      />
      <PhoneSettingsGroup
        title={t("profile.security.title")}
        rows={[
          {
            label: t("profile.username.label"),
            value: profile.username || t("profile.username.not_set"),
            valueTone: profile.username ? undefined : "empty",
            onClick: () => setOpen("credentials"),
          },
          {
            label: t("auth.field.password"),
            value: profile.has_password ? t("profile.password.is_set") : t("profile.password.not_set"),
            valueTone: profile.has_password ? "good" : "empty",
            onClick: () => setOpen("credentials"),
          },
          { label: t("profile.passkeys.title"), value: more, onClick: () => setOpen("passkeys") },
          ...(profile.has_password ? [{ label: t("profile.twofactor.title"), value: more, onClick: () => setOpen("twofactor") }] : []),
        ]}
      />
      <PhoneSettingsGroup
        title={t("web.settings.tab.appearance")}
        rows={[
          { label: t("web.phone.dark"), toggle: { on: dark, onChange: (on) => theme?.updateTheme({ mode: on ? "dark" : "light" }) } },
          { label: t("web.settings.tab.appearance"), value: more, href: "/account/settings/appearance" },
        ]}
      />
      <PhoneSettingsGroup
        title={t("web.phone.other")}
        rows={[
          { label: t("web.menu.app_store"), value: more, href: "/account/apps" },
          { label: t("me.view.leave_title"), value: more, onClick: () => setOpen("leave") },
        ]}
      />
      <button
        type="button"
        onClick={() => void signOut((href) => router.replace(href))}
        className="tone-red flex h-[52px] items-center justify-center gap-2 rounded-2xl border border-[var(--tone-line)] bg-surface text-[15px] font-bold text-[var(--tone-ink)] [&>svg]:size-[18px]"
      >
        <LogOut aria-hidden />
        {t("web.action.logout")}
      </button>
    </div>
  );
}
