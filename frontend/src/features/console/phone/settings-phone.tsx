"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Тохиргоо on a phone (usePhone), as the 2026-10 mobile
// prototype draws it: groups of rows, each a value, a switch or a way to where
// that thing is edited — the operator's account (features/console/
// profile-account, opened in place behind «‹ Тохиргоо») or Settings' other
// screens, whose tab bar the phone does not draw (settings-nav).

import { useState } from "react";

import { cn } from "@gerege-systems/ui";
import { cp } from "@/features/console/api";
import { useConsole } from "@/features/console/console";
import ProfileAccount from "@/features/console/profile-account";
import { useResource } from "@/shared/hooks/use-resource";
import { LOCALES, useI18n, type TranslationKey } from "@/shared/i18n";
import { PhonePageHead, PhoneSettingsGroup, PhoneSheet, type PhoneSettingRow } from "@/shared/phone-ui";
import { useOptionalTheme } from "@/shell/theme";

const k = (key: string) => key as TranslationKey;

export function SettingsPhone() {
  const { t, locale, setLocale, availableLocales } = useI18n();
  const theme = useOptionalTheme();
  const { operator } = useConsole();
  const [account, setAccount] = useState(false);
  const [languages, setLanguages] = useState(false);
  const facts = useResource(
    async () => {
      const [me, catalog] = await Promise.all([cp.myActivity().catch(() => null), cp.catalogOverview().catch(() => null)]);
      return { eid: me?.account.eid_linked, version: catalog?.platform.platform };
    },
    { initial: { eid: undefined as boolean | undefined, version: undefined as string | undefined } },
  );
  const settingsLabel = t(k("cp.app.settings"));

  if (account)
    return (
      <>
        <PhonePageHead
          back={{
            label: settingsLabel,
            onClick: () => {
              setAccount(false);
              // The eID may have been linked or unlinked in there.
              void facts.reload();
            },
          }}
          title={t(k("cp.section.account"))}
        />
        <ProfileAccount />
      </>
    );

  const more = "›";
  const general: PhoneSettingRow[] = [
    { label: t(k("cp.section.account")), value: more, onClick: () => setAccount(true) },
    {
      label: t("base.field.language"),
      value: LOCALES.find((entry) => entry.code === locale)?.label ?? locale,
      onClick: () => setLanguages(true),
    },
    ...(theme
      ? [{ label: t(k("cp.m.settings.dark")), toggle: { on: theme.resolvedMode === "dark", onChange: () => theme.toggleMode() } }]
      : []),
  ];
  const security: PhoneSettingRow[] = [
    {
      label: t(k("cp.m.settings.eid")),
      value: facts.data.eid === undefined ? "" : t(k(facts.data.eid ? "cp.profile.eid_linked" : "cp.profile.eid_not_linked")),
      valueTone: facts.data.eid ? "good" : undefined,
      onClick: () => setAccount(true),
    },
    { label: t(k("cp.action.change_password")), value: more, onClick: () => setAccount(true) },
    { label: t(k("cp.m.settings.history")), value: more, href: "/cp/profile?tab=activity" },
  ];
  // Settings' other screens (backend console/apps/builtin.go), then the running version.
  const platform: PhoneSettingRow[] = [
    { label: t(k("cp.m.settings.platform_config")), value: more, href: "/cp/config" },
    { label: t(k("cp.section.announcements")), value: more, href: "/cp/announcements" },
    { label: t(k("cp.apps.title")), value: more, href: "/cp/apps" },
    { label: t(k("cp.section.updates")), value: more, href: "/cp/ops/updates" },
    ...(facts.data.version ? [{ label: t(k("cp.field.version")), value: facts.data.version }] : []),
  ];

  return (
    <>
      <PhonePageHead title={settingsLabel} sub={[operator.name, operator.email].filter(Boolean).join(" · ")} />
      <PhoneSettingsGroup title={t(k("cp.config.general"))} rows={general} />
      <PhoneSettingsGroup title={t(k("cp.profile.security"))} rows={security} />
      <PhoneSettingsGroup title={t(k("cp.group.platform"))} rows={platform} />
      <PhoneSheet open={languages} onOpenChange={setLanguages} title={t("base.field.language")}>
        <div role="radiogroup" aria-label={t("base.field.language")} className="flex flex-col gap-1">
          {availableLocales.map((code) => (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={code === locale}
              onClick={() => {
                setLocale(code);
                setLanguages(false);
              }}
              className={cn(
                "flex min-h-[52px] items-center rounded-[14px] border px-3.5 text-start text-[15px] text-foreground",
                code === locale ? "border-accent bg-accent-soft font-extrabold" : "border-line bg-surface font-semibold",
              )}
            >
              {LOCALES.find((entry) => entry.code === code)?.label ?? code}
            </button>
          ))}
        </div>
      </PhoneSheet>
    </>
  );
}
