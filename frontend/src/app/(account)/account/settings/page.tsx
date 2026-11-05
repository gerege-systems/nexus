"use client";

import { Lock } from "lucide-react";
import { AccountSettings } from "@/features/profile/account-settings";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";

/** «Нэвтрэлт ба аюулгүй байдал»: preferences, sign-in methods, leaving (features/profile/account-settings). */
export default function AccountSettingsPage() {
  const { t } = useI18n();
  const phone = usePhone();
  return (
    <>
      {!phone && (
        <PageHeader icon={<Lock className="size-6" />} title={t("web.settings.security.title")} subtitle={t("web.settings.security.sub")} />
      )}
      <AccountSettings />
    </>
  );
}
