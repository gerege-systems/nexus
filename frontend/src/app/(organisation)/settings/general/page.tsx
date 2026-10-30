"use client";

import OrganisationProfile from "@/features/organisation/organisation-profile";
import { OrganisationSettings } from "@/features/organisation/organisation-settings";
import { OrganisationSettingsPhone } from "@/features/organisation/settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

/** The organisation's record, then its defaults and its door — everything an administrator sets about it; on a phone, Тохиргоо's summary. */
export default function OrganisationGeneralSettingsPage() {
  const phone = usePhone();
  if (phone) return <OrganisationSettingsPhone />;
  return (
    <div className="flex flex-col gap-4">
      <OrganisationProfile />
      <OrganisationSettings />
    </div>
  );
}
