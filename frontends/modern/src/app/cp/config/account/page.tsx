"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SettingsPhone } from "@/portals/admin/console/phone/settings-phone";
import { usePhone } from "@/shared/hooks/use-phone";

/**
 * The operator's account is on their profile now (/cp/profile, with the dashboard): a computer goes there.
 * On a phone this stays Settings' summary, the screen its other rows lead back to.
 */
export default function ConsoleAccountPage() {
  const phone = usePhone();
  const router = useRouter();
  useEffect(() => {
    if (!phone) router.replace("/cp/profile");
  }, [phone, router]);
  return phone ? <SettingsPhone /> : null;
}
