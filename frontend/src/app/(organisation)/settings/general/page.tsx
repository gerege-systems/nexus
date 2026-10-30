import OrganisationProfile from "@/features/organisation/organisation-profile";
import { OrganisationSettings } from "@/features/organisation/organisation-settings";

/** The organisation's record, then its defaults and its door — everything an administrator sets about it. */
export default function OrganisationGeneralSettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <OrganisationProfile />
      <OrganisationSettings />
    </div>
  );
}
