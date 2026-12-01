"use client";

/**
 * The operator's own front page, in the user dashboard's design: a greeting, their account — name,
 * password, e-ID (portals/admin/console/profile-account; once Тохиргоо › Бүртгэл, now here, one page) —
 * then the figures and what they did lately (portals/admin/console/operator-dashboard). The full
 * history is the second tab.
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent } from "@/components/ui/tabs";

import { OperatorActivity, OperatorOverview } from "@/portals/admin/console/operator-dashboard";
import ProfileAccount from "@/portals/admin/console/profile-account";
import { cp, type MyActivity } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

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
  // The tab is the address's, so the menu can list the tabs and the health (/cp) can be the third.
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab: Tab = asked && (TABS as readonly string[]).includes(asked) ? (asked as Tab) : "overview";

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

  // The greeting and the tabs are the console frame's, over this page and the health (portals/admin/console/dashboard-tabs).
  return (
    <div className="w-full space-y-6">
      <Tabs value={tab}>
        <TabsContent value="overview" className="motion-tab mt-4 space-y-6">
          <ProfileAccount />
          <OperatorOverview data={data} onActivity={() => router.replace("?tab=activity")} />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-4">
          <OperatorActivity data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
