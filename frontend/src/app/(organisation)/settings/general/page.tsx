"use client";

import OrganisationProfile from "@/features/organisation/organisation-profile";
import { OrganisationSettings } from "@/features/organisation/organisation-settings";
import { OrganisationSettingsPhone } from "@/features/organisation/settings-phone";
import { Landmark } from "lucide-react";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n } from "@/shared/i18n";
import { ScreenTitle } from "@/shell/page-header";

/** The organisation's record, then its defaults and its door — everything an administrator sets about it; on a phone, Тохиргоо's summary. */
export default function OrganisationGeneralSettingsPage() {
  const phone = usePhone();
  const { t } = useI18n();
  if (phone) return <OrganisationSettingsPhone />;
  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle icon={<Landmark />} title={t("web.settings.profile.title")} subtitle={t("web.settings.profile.sub")} />
      <OrganisationProfile />
      <OrganisationSettings />
    </div>
  );
}
