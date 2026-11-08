"use client";

import { Mail } from "lucide-react";
import { Card } from "@gerege-systems/ui";
import { EmailRow } from "@/features/profile/email-row";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";

/** «Имэйл баталгаажуулах»: the account's address, proven or changed by a mailed code (backend profile/email.go). */
export default function EmailSettingsPage() {
  const { t } = useI18n();
  return (
    <>
      <PageHeader icon={<Mail className="size-6" />} title={t("profile.email.verify_title")} subtitle={t("profile.email.page_sub")} />
      <Card padding="none" className="overflow-hidden rounded-3xl border-line shadow-none">
        <EmailRow onChange={() => undefined} />
      </Card>
    </>
  );
}
