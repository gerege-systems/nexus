"use client";

import { Smartphone } from "lucide-react";
import { Card } from "@gerege-systems/ui";
import { PhoneRow } from "@/features/profile/phone-row";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";

/** «Утас баталгаажуулах»: the person's number, proven by a code sent by SMS (backend profile/phone.go). */
export default function PhoneSettingsPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader icon={<Smartphone className="size-6" />} title={t("profile.phone.title")} subtitle={t("profile.phone.page_sub")} />
      <Card padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
        <PhoneRow />
      </Card>
    </>
  );
}
