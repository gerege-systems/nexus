"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Button, Card, EmptyState, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, cn, toast } from "@gerege-systems/ui";
import { ChartLine, ChevronRight, LayoutGrid, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { formatDay } from "@/shared/datetime";
import { kindOf, miniappApi, type DevApp } from "@/features/miniapp/api/miniapp";
import { PageHeader } from "@/shell/page-header";
import { appear, useSheetHost, useTabDirection } from "@/shared/motion";
import { AppIcon, KindBadge, MiniappState, ReviewBadge, StatusBadge } from "../parts";
import { RegisterSheet } from "./register-sheet";

const FILTERS = ["all", "draft", "in_review", "live"] as const;
type Filter = (typeof FILTERS)[number];

/**
 * Where the console lives: the module's own menu, or the developer site's copy
 * of it (app/dev/miniapp), which serves the same screens on developer.*.
 */
export function useAppsBase(): string {
  return usePathname()?.startsWith("/dev/") ? "/dev/miniapp" : "/apps/miniapp/apps";
}

/** Where an app's editor lives. */
export const editorPath = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`;

function matches(app: DevApp, filter: Filter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "draft":
      return app.review_status === "draft" || app.review_status === "rejected";
    case "in_review":
      return app.review_status === "in_review";
    case "live":
      return app.review_status === "approved" || app.review_status === "suspended";
  }
}

/**
 * The developer console's first screen: this organisation's mini apps, and
 * registering another. Row-level security keeps the list to the organisation's
 * own (tenant_isolation); the screen only arranges it.
 */
export function DevApps() {
  const { t } = useI18n();
  const { can } = useAccess();
  const router = useRouter();
  const base = useAppsBase();
  const host = useSheetHost();
  const [apps, setApps] = useState<DevApp[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [registering, setRegistering] = useState(false);
  const direction = useTabDirection(FILTERS, filter);

  const load = useCallback(async () => {
    try {
      const list = await miniappApi.listApps();
      setApps(list.apps || []);
      setError(null);
    } catch (err) {
      setError(err);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((value) => [value, (apps || []).filter((app) => matches(app, value)).length])),
    [apps],
  );
  const manage = can("miniapp.manage");

  const header = (
    <PageHeader
      icon={<LayoutGrid className="size-5" />}
      title={t("miniapp.dev.title")}
      subtitle={t("miniapp.dev.subtitle")}
      actions={
        apps ? (
          <div className="flex flex-wrap gap-2">
            {apps.length > 0 ? (
              <Button variant="outline" asChild>
                <Link href={`${base}/analytics`}>
                  <ChartLine aria-hidden />
                  {t("miniapp.analytics.org_link")}
                </Link>
              </Button>
            ) : null}
            {manage ? (
              <Button variant="primary" leadingIcon={<Plus aria-hidden />} onClick={() => setRegistering(true)}>
                {t("miniapp.action.register")}
              </Button>
            ) : null}
          </div>
        ) : null
      }
    />
  );

  if (error && !apps) {
    return (
      <div className="space-y-6">
        {header}
        <MiniappState error={error} onRetry={() => void load()} />
      </div>
    );
  }

  const shown = (apps || []).filter((app) => matches(app, filter));

  return (
    <div className="space-y-6" {...host}>
      {header}
      {!apps ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton className="h-10 w-80 rounded-full" />
          <Skeleton variant="card" className="h-20" />
          <Skeleton variant="card" className="h-20" />
        </div>
      ) : apps.length === 0 ? (
        <EmptyState
          className="motion-appear rounded-xl border border-line bg-surface py-16"
          icon={<LayoutGrid />}
          title={t("miniapp.dev.empty_title")}
          description={t("miniapp.dev.empty_body")}
          action={
            manage ? (
              <Button variant="primary" leadingIcon={<Plus aria-hidden />} onClick={() => setRegistering(true)}>
                {t("miniapp.action.register")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
          <TabsList variant="pills" aria-label={t("miniapp.dev.filter")}>
            {FILTERS.map((value) => (
              <TabsTrigger key={value} value={value} className="motion-press">
                {t(`miniapp.dev.filter_${value}`)}
                <span className="ms-1.5 tabular text-xs opacity-70">{counts[value]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={filter} key={filter} className="motion-tab mt-4" data-direction={direction}>
            {shown.length === 0 ? (
              <EmptyState
                className="rounded-xl border border-line bg-surface py-12"
                icon={<LayoutGrid />}
                title={t("miniapp.dev.none_here")}
              />
            ) : (
              <ul className="grid gap-3 lg:grid-cols-2">
                {shown.map((app, i) => {
                  const anim = appear(i);
                  return (
                    <li key={app.id} className={anim.className} style={anim.style}>
                      <Card variant="interactive" padding="none" asChild>
                        <Link
                          href={editorPath(base, app.id)}
                          className="motion-press flex items-center gap-4 p-4 focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} />
                          <span className="min-w-0 flex-1 space-y-1">
                            <span className="flex flex-wrap items-center gap-2">
                              <span className="truncate font-semibold text-foreground">{app.name}</span>
                              <KindBadge kind={kindOf(app)} />
                              <ReviewBadge status={app.review_status} />
                              {app.review_status === "approved" ? <StatusBadge status={app.status} /> : null}
                            </span>
                            <span className="block truncate text-xs text-muted">
                              <span className="font-mono">{app.slug}</span> · {t(`miniapp.category.${app.category}`)} ·{" "}
                              {app.allowed_origins[0] ?? "—"}
                            </span>
                            <span className="block text-xs text-muted">
                              {t("miniapp.dev.updated", { date: formatDay(app.updated_at) })}
                            </span>
                          </span>
                          <ChevronRight className={cn("size-4 shrink-0 text-muted")} aria-hidden />
                        </Link>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      )}

      {!manage && apps && apps.length > 0 ? <p className="text-xs text-muted">{t("miniapp.dev.manage_hint")}</p> : null}

      <RegisterSheet
        open={registering}
        onOpenChange={setRegistering}
        onRegistered={(app) => {
          toast({ variant: "success", title: t("miniapp.register.done") });
          setApps((current) => [app, ...(current || [])]);
          router.push(editorPath(base, app.id));
        }}
      />
    </div>
  );
}
