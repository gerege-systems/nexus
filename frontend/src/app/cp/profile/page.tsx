"use client";

/**
 * The operator's own front page, in the user dashboard's design: a greeting,
 * the figures and what they did lately (features/console/operator-dashboard).
 * Their account — name, password, eID — is Тохиргоо › Бүртгэл
 * (/cp/config/account). The full history is the second tab.
 */

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Skeleton, Tabs, TabsContent } from "@gerege-systems/ui";

import { OperatorActivity, OperatorOverview } from "@/features/console/operator-dashboard";
import { cp, type MyActivity } from "@/features/console/api";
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

  const { account } = data;
  const name = account.name || account.email;

  return (
    <div className="w-full space-y-6">
      <header className="min-w-0">
        <h1 className="truncate text-2xl font-semibold text-foreground">{t("home.view.greeting", { name })}</h1>
        <p className="truncate text-sm text-muted">{t("cp.profile.lede")}</p>
      </header>

      <Tabs value={tab}>
        <TabsContent value="overview" className="motion-tab mt-4">
          <OperatorOverview data={data} onActivity={() => router.replace("?tab=activity")} />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-4">
          <OperatorActivity data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
