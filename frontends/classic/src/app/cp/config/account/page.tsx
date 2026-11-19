"use client";

import ProfileAccount from "@/features/console/profile-account";
import { SettingsPhone } from "@/features/console/phone/settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

/** Тохиргоо › Бүртгэл: the operator's own account — name, password, e-ID (features/console/profile-account); on a phone, Settings' summary. */
export default function ConsoleAccountPage() {
  return usePhone() ? <SettingsPhone /> : <ProfileAccount />;
}
