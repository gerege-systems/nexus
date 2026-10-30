"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert, EmptyState, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger } from "@gerege-systems/ui";
import { ArrowLeft, SearchX } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { errorStatus } from "@/shared/api/error";
import { kindOf, miniappApi, type DevApp } from "@/features/miniapp/api/miniapp";
import { useSheetHost, useTabDirection } from "@/features/landing/motion";
import { AppIcon, KindBadge, MiniappState, ReviewBadge, StatusBadge } from "../parts";
import { useAppsBase } from "./dev-apps";
import { SettingsTab } from "./settings-tab";
import { ManifestTab } from "./manifest-tab";
import { KeysTab } from "./keys-tab";
import { WebhookEndpointsTab } from "./webhook-endpoints-tab";
import { TerminalsTab } from "./terminals-tab";
import { SubMerchantsTab } from "./sub-merchants-tab";
import { SettlementsTab } from "./settlements-tab";
import { SandboxTab } from "./sandbox-tab";
import { AuditTab } from "./audit-tab";
import { AnalyticsTab } from "./analytics-tab";
import { ReviewCard } from "./review-card";

/**
 * Every tab the editor can have, in order (docs/developer-platform.md §4.1).
 * This list is C2a's (§7.3); a package that brings a tab's screen fills its
 * own file — TerminalsTab and SubMerchantsTab (C2c), SettlementsTab — and does
 * not reorder these.
 */
export const EDITOR_TABS = [
  "settings",
  "manifest",
  "keys",
  "endpoints",
  "terminals",
  "sub_merchants",
  "settlements",
  "sandbox",
  "analytics",
  "audit",
  "go_live",
] as const;
export type EditorTab = (typeof EDITOR_TABS)[number];

/**
 * The tabs an app has. A merchant proves no origin, so it has no manifest; the
 * terminals and sub-merchants are a merchant's (merchant-payments §2, §5); a
 * settlement is money, so it is for an app that takes payments.
 */
export function editorTabs(app: Pick<DevApp, "kind" | "scopes">): EditorTab[] {
  const merchant = kindOf(app) === "merchant";
  const payments = merchant || app.scopes.includes("payments");
  return EDITOR_TABS.filter((tab) => {
    if (tab === "manifest") return !merchant;
    if (tab === "terminals" || tab === "sub_merchants") return merchant;
    if (tab === "settlements") return payments;
    return true;
  });
}


/**
 * One app, its tabs: its settings, the manifest that proves its origin (a
 * mini app's), the API keys its backend runs on, the webhook endpoints and
 * their delivery log, a merchant's terminals and sub-merchants, its
 * settlements, the sandbox (test payments and their simulation, test users),
 * its numbers, what happened to it, and going live (review).
 *
 * The app is held here and handed down; every tab that changes it hands the
 * new copy back up (`onChange`), so the version the settings form edits is
 * always the one the server last answered with — a credential rotation or a
 * manifest check bumps it, and a form still holding the old number would be
 * refused as a conflict with itself.
 */
export function AppEditor({ id }: { id: string }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const base = useAppsBase();
  const host = useSheetHost();
  const [app, setApp] = useState<DevApp | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [tab, setTab] = useState<EditorTab>("settings");
  const tabs = useMemo(() => (app ? editorTabs(app) : [...EDITOR_TABS]), [app]);
  const direction = useTabDirection(tabs, tab);
  // A tab the app no longer has (its kind or scopes changed) is not left open.
  const shown: EditorTab = tabs.includes(tab) ? tab : "settings";

  const reload = useCallback(async (): Promise<DevApp | null> => {
    try {
      const fresh = await miniappApi.getApp(id);
      setApp(fresh);
      setError(null);
      return fresh;
    } catch (err) {
      setError(err);
      return null;
    }
  }, [id]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const back = (
    <Link
      href={base}
      aria-label={t("miniapp.editor.back")}
      className="motion-press inline-grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-hover hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <ArrowLeft className="size-4" aria-hidden />
    </Link>
  );

  if (!app) {
    if (error) {
      return (
        <div className="space-y-6">
          {back}
          {errorStatus(error) === 404 ? (
            <EmptyState
              className="motion-appear rounded-xl border border-line bg-surface py-16"
              icon={<SearchX />}
              title={t("miniapp.editor.not_found_title")}
              description={t("miniapp.editor.not_found_body")}
            />
          ) : (
            <MiniappState error={error} onRetry={() => void reload()} />
          )}
        </div>
      );
    }
    return (
      <div className="space-y-6" role="status" aria-label={t("base.message.loading")}>
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-xl" />
          <Skeleton className="h-7 w-56" />
        </div>
        <Skeleton className="h-10 w-full max-w-xl rounded-full" />
        <Skeleton variant="card" className="h-72" />
      </div>
    );
  }

  const manage = can("miniapp.manage");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6" {...host}>
      <header className="flex flex-wrap items-center gap-3">
        {back}
        <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-semibold text-foreground">{app.name}</h1>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            <span className="font-mono text-xs">{app.slug}</span>
            <span aria-hidden>·</span>
            <span className="tabular text-xs">{t("miniapp.editor.version", { version: app.version })}</span>
            <KindBadge kind={kindOf(app)} />
            <ReviewBadge status={app.review_status} />
            {app.review_status === "approved" ? <StatusBadge status={app.status} /> : null}
          </p>
        </div>
      </header>

      {app.review_note && (app.review_status === "rejected" || app.review_status === "suspended") ? (
        <Alert variant={app.review_status === "rejected" ? "danger" : "warning"} title={t(`miniapp.editor.note_${app.review_status}`)}>
          {app.review_note}
        </Alert>
      ) : null}

      <Tabs value={shown} onValueChange={(value) => setTab(value as EditorTab)}>
        <div className="-mx-1 max-w-full overflow-x-auto px-1 pb-1">
          <TabsList variant="pills" aria-label={t("miniapp.editor.sections")}>
            {tabs.map((value) => (
              <TabsTrigger key={value} value={value} className="motion-press">
                {t(`miniapp.tab.${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="settings" className="motion-tab mt-4" data-direction={direction}>
          <SettingsTab app={app} manage={manage} onChange={setApp} reload={reload} />
        </TabsContent>
        {tabs.includes("manifest") ? (
          <TabsContent value="manifest" className="motion-tab mt-4" data-direction={direction}>
            <ManifestTab app={app} manage={manage} reload={reload} />
          </TabsContent>
        ) : null}
        <TabsContent value="keys" className="motion-tab mt-4" data-direction={direction}>
          <KeysTab app={app} manage={manage} reload={reload} />
        </TabsContent>
        <TabsContent value="endpoints" className="motion-tab mt-4" data-direction={direction}>
          <WebhookEndpointsTab app={app} manage={manage} reload={reload} />
        </TabsContent>
        {tabs.includes("terminals") ? (
          <TabsContent value="terminals" className="motion-tab mt-4" data-direction={direction}>
            <TerminalsTab app={app} manage={manage} />
          </TabsContent>
        ) : null}
        {tabs.includes("sub_merchants") ? (
          <TabsContent value="sub_merchants" className="motion-tab mt-4" data-direction={direction}>
            <SubMerchantsTab app={app} manage={manage} />
          </TabsContent>
        ) : null}
        {tabs.includes("settlements") ? (
          <TabsContent value="settlements" className="motion-tab mt-4" data-direction={direction}>
            <SettlementsTab app={app} manage={manage} />
          </TabsContent>
        ) : null}
        <TabsContent value="sandbox" className="motion-tab mt-4" data-direction={direction}>
          <SandboxTab app={app} manage={manage} onGoTo={setTab} />
        </TabsContent>
        <TabsContent value="analytics" className="motion-tab mt-4" data-direction={direction}>
          <AnalyticsTab app={app} />
        </TabsContent>
        <TabsContent value="audit" className="motion-tab mt-4" data-direction={direction}>
          <AuditTab app={app} />
        </TabsContent>
        <TabsContent value="go_live" className="motion-tab mt-4" data-direction={direction}>
          <ReviewCard app={app} manage={manage} onChange={setApp} onGoTo={setTab} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
