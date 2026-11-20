"use client";

import OrganisationProfile from "@/portals/org/organisation/organisation-profile";
import { Landmark } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { ScreenTitle } from "@/shell/page-header";

/** The organisation's record (its door is /org/settings/join); a phone shows it the same way, under the settings' tray. */
export default function OrganisationGeneralSettingsPage() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col gap-4">
      <ScreenTitle icon={<Landmark />} title={t("web.settings.profile.title")} subtitle={t("web.settings.profile.sub")} />
      <OrganisationProfile />
    </div>
  );
}
