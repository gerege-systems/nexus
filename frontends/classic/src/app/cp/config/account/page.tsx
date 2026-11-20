"use client";

import ProfileAccount from "@/portals/admin/console/profile-account";
import { SettingsPhone } from "@/portals/admin/console/phone/settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

/** Тохиргоо › Бүртгэл: the operator's own account — name, password, e-ID (portals/admin/console/profile-account); on a phone, Settings' summary. */
export default function ConsoleAccountPage() {
  return usePhone() ? <SettingsPhone /> : <ProfileAccount />;
}
