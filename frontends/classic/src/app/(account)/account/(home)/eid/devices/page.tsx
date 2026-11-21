"use client";
import { Smartphone } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { PageHeader } from "@/shell/page-header";
import { Devices, type TP } from "@/features/auth/eid/person-record";

export default function Page() {
  const { t } = useI18n();
  const T: TP["T"] = (k, v) => t(k, v);
  return (
    <div className="space-y-6">
      <PageHeader icon={<Smartphone className="w-5 h-5" />} title={t("profile.eid.tab.devices")} subtitle={t("profile.eid.lede")} />
      <div className="profile">
        <Devices T={T} />
      </div>
    </div>
  );
}
