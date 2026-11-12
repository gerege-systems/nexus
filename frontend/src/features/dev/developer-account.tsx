"use client";

import Link from "next/link";
import { CircleUser } from "lucide-react";
import { Card, ErrorState, Skeleton } from "@gerege-systems/ui";
import { PageHeader } from "@/shell/page-header";
import { api } from "@/shell/api";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

/** «Миний бүртгэл» on developer.*: who is signed in here (GET /auth/me); /cp/profile is not served on this host. */
export default function DeveloperAccountPage() {
  const { t } = useI18n();
  const me = useResource(() => api.getMe(), { initial: null as Awaited<ReturnType<typeof api.getMe>> | null });
  if (me.failed) return <ErrorState variant="generic" onRetry={() => void me.reload()} />;
  if (!me.data) return <Skeleton variant="card" className="h-48" />;
  const rows: [string, string][] = [
    [t("developer.account.name"), me.data.name],
    [t("developer.account.email"), me.data.email],
    [t("developer.account.workspace"), me.data.tenant_name],
  ];
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<CircleUser className="size-6" />}
        title={t("developer.account.title")}
        subtitle={t("developer.account.subtitle")}
      />
      <Card padding="none" className="divide-y divide-line p-0">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-2 px-5 py-4 text-sm">
            <span className="text-foreground-muted">{label}</span>
            <span className="font-medium break-all text-foreground">{value || "—"}</span>
          </div>
        ))}
      </Card>
      <Link href="/dev/workspace" className="text-sm font-semibold text-accent">
        {t("developer.account.change_workspace")}
      </Link>
    </div>
  );
}
