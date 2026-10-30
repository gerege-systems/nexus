"use client";

/**
 * The operator's own front page: a greeting, then their account — name,
 * password, eID (src/features/console/ProfileAccount) — and what they did lately.
 * One account view, not two: an overview card that repeated the account
 * beside a Профайл tab holding the same account said everything twice.
 * The full history is the second tab. (/cp/profile/account and the old
 * ?tab=profile both land here.)
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Activity } from "lucide-react";
import {
  Card,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@gerege-systems/ui";

import ProfileAccount from "@/features/console/profile-account";
import { cp, type MyActivity } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { auditAction, auditReason, auditTarget } from "@/features/console/audit-action";

const TABS = ["overview", "activity"] as const;
type Tab = (typeof TABS)[number];

export default function ProfileDashboardPage() {
  // ?tab= is read through useSearchParams, which Next wants inside a boundary.
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <ProfileDashboard />
    </Suspense>
  );
}

function ProfileDashboard() {
  const { t } = useI18n();
  const [data, setData] = useState<MyActivity | null>(null);
  const [failure, setFailure] = useState("");
  const [tab, setTab] = useState<Tab>("overview");
  const asked = useSearchParams().get("tab");
  useEffect(() => {
    if (asked && (TABS as readonly string[]).includes(asked)) setTab(asked as Tab);
  }, [asked]);

  const load = useCallback(async () => {
    try {
      setData(await cp.myActivity());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failure) {
    return (
      <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
        {failure}
      </p>
    );
  }
  if (!data) {
    return (
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" role="status" aria-label={t("base.message.loading")}>
        <Skeleton variant="card" className="h-72 md:col-span-2 xl:row-span-2" />
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="card" className="h-36" />
        ))}
      </div>
    );
  }

  const { account, activity } = data;
  const name = account.name || account.email;

  return (
    <div className="w-full space-y-6">
      <header className="min-w-0">
        <h1 className="truncate text-2xl font-semibold text-foreground">{t("home.view.greeting", { name })}</h1>
        <p className="truncate text-sm text-muted">{t("cp.profile.lede")}</p>
      </header>

      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <div className="-mx-1 max-w-full min-w-0 overflow-x-auto px-1 py-0.5">
          <TabsList variant="pills" aria-label={t("home.tab.label")}>
            {TABS.map((value) => (
              <TabsTrigger key={value} value={value} className="motion-press">
                {t(`home.tab.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="motion-tab mt-4 space-y-4">
          <ProfileAccount />
          <ActivityTable activity={activity.slice(0, 5)} />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-4">
          <ActivityTable activity={activity} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ActivityTable({ activity }: { activity: MyActivity["activity"] }) {
  const { t } = useI18n();
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <Activity className="size-4 text-muted" aria-hidden />
        <h2 className="text-sm font-semibold text-foreground">{t("cp.profile.recent")}</h2>
      </div>
      <Table containerClassName="rounded-none border-0">
        <TableHeader>
          <TableRow>
            <TableHead>{t("cp.field.action")}</TableHead>
            <TableHead>{t("cp.field.target")}</TableHead>
            <TableHead>{t("cp.field.when")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {activity.map((entry, index) => (
            <TableRow key={index}>
              <TableCell>
                <strong className="text-foreground">{auditAction(entry.action, t)}</strong>
                {/* The console no longer asks for a reason; one shows only where it was written. */}
                {entry.reason && <span className="block text-xs text-muted">{auditReason(entry.reason, t)}</span>}
              </TableCell>
              <TableCell>{auditTarget(entry, t)}</TableCell>
              <TableCell>{formatMoment(entry.created_at)}</TableCell>
            </TableRow>
          ))}
          {activity.length === 0 && (
            <TableRow>
              <TableCell colSpan={3} className="py-8 text-center text-foreground-muted">
                {t("cp.profile.no_activity")}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}
