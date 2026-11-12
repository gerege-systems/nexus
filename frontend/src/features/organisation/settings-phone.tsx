"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisation's Тохиргоо on a phone (usePhone), as the 2026-10 mobile
// prototype draws it: the record's legal lines and the defaults as rows, each
// opening the form that edits it (organisation-profile, organisation-settings)
// in place behind «‹ Тохиргоо»; Тохиргоо's other tabs as rows, since the phone
// draws no tab bar (app/(organisation)/settings/layout); and signing out.

import { useState } from "react";
import { useRouter } from "next/navigation";

import OrganisationProfile from "@/features/organisation/organisation-profile";
import { OrganisationSettings } from "@/features/organisation/organisation-settings";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import type { Organisation } from "@/shared/org-profile";
import { PhonePageHead, PhoneSettingsGroup, type PhoneSettingRow } from "@/shared/phone-ui";
import { api } from "@/shell/api";
import { useAccess } from "@/shell/permissions";
import { signOut } from "@/shell/sign-out";
import { joinPolicyFact } from "@/shared/org-profile";
import { LogoutCard } from "@/shell/logout-card";

export function OrganisationSettingsPhone() {
  const { t } = useI18n();
  const router = useRouter();
  const { isAdmin } = useAccess();
  const { allowed: partnerships } = useAccess("partners.manage");
  const [open, setOpen] = useState<"legal" | "general" | null>(null);
  const organisation = useResource(async () => (await api.getOrganisation()) as Organisation, {
    initial: null as Organisation | null,
  });
  const settingsLabel = t("web.menu.settings");
  const titles = { legal: t("web.phone.settings.legal"), general: t("web.phone.settings.general") };

  if (open)
    return (
      <>
        <PhonePageHead
          back={{
            label: settingsLabel,
            onClick: () => {
              setOpen(null);
              void organisation.reload();
            },
          }}
          title={titles[open]}
        />
        {open === "legal" ? <OrganisationProfile /> : <OrganisationSettings />}
      </>
    );

  const org = organisation.data;
  const row = (label: string, value: string | undefined, edit: "legal" | "general" | null): PhoneSettingRow => ({
    label,
    value: value?.trim() || t("core.dashboard.fact.none"),
    valueTone: value?.trim() ? undefined : "empty",
    onClick: edit ? () => setOpen(edit) : undefined,
  });
  // The defaults' form is an administrator's alone (organisation-settings); the record opens read-only to others.
  const defaults = isAdmin ? "general" : null;
  const address = org ? [org.province, org.district, org.khoroo, org.address_line].filter((part) => part?.trim()).join(", ") : "";
  const policy = org?.join_policy || "on_request";

  return (
    <>
      <PhonePageHead title={settingsLabel} sub={org ? [org.name, org.slug].filter(Boolean).join(" · ") : undefined} />
      {org ? (
        <>
          <PhoneSettingsGroup
            title={titles.legal}
            rows={[
              row(t("web.phone.settings.legal_name"), org.legal_name, "legal"),
              row(t("web.phone.settings.registration"), org.registration_number, "legal"),
              row(t("web.phone.settings.tax"), org.tax_number, "legal"),
              row(t("core.group.address"), address, "legal"),
            ]}
          />
          <PhoneSettingsGroup
            title={titles.general}
            rows={[
              row(t("core.field.timezone"), org.timezone, defaults),
              row(t("core.field.currency"), org.currency, defaults),
              {
                label: t("core.dashboard.fact.join"),
                value: t(joinPolicyFact(policy)),
                // The door is a screen of its own (/settings/join), an administrator's.
                ...(isAdmin ? { href: "/settings/join" } : {}),
              },
            ]}
          />
        </>
      ) : null}
      <PhoneSettingsGroup
        title={t("web.phone.other")}
        rows={[
          { label: t("web.settings.tab.access"), value: "›", href: "/settings/access" },
          ...(partnerships ? [{ label: t("partners.settings.title"), value: "›", href: "/settings/partners" }] : []),
          ...(isAdmin ? [{ label: t("offerings.settings.title"), value: "›", href: "/settings/services" }] : []),
          ...(isAdmin ? [{ label: t("web.settings.tab.integrations"), value: "›", href: "/settings/integrations" }] : []),
          ...(isAdmin ? [{ label: t("web.menu.app_store"), value: "›", href: "/apps" }] : []),
        ]}
      />
      <LogoutCard onClick={() => void signOut((href) => router.replace(href))} />
    </>
  );
}
