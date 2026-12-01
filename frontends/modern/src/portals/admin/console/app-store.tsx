"use client";

/**
 * The console's App Store.
 *
 * It looks and behaves like the organisation's own — the same toolbar, the
 * same cards — because an operator who has used one already knows the other.
 *
 * Two tabs. Global is the catalogue the sync fetches — every app the registry
 * serves anyone — and an operator adds apps from it to Local, this
 * deployment's own store: the organisations' store offers only those, and so
 * does the console's. Local draws the console's apps with their install and
 * enable controls (the core's own installable apps, such as Ops, among them)
 * and the organisation apps with «Хасах», which takes an app out of the store
 * and leaves its installations alone. Platform and Settings, which the API
 * lists as built in, are not rows: they are the core itself.
 */

import React, { useCallback, useEffect, useState } from "react";
import { ArrowUpCircle, Download, History, MinusCircle, Power, PowerOff, ShieldCheck, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { useAction } from "@/portals/admin/console/action";
import AppAudienceDialog from "@/portals/admin/console/app-audience";
import { cp, type ListedApp, type StoreApp } from "@/portals/admin/console/api";
import { useReloadConsoleApps } from "@/portals/admin/console/console";
import ConsoleAppHistory from "@/portals/admin/console/console-app-history";
import { GlobalApps, kindLabel, storeMatch, type KindFilter } from "@/portals/admin/console/global-apps";
import { StoreCards, type StoreCard } from "@/portals/admin/console/store-cards";
import type { ViewMode } from "@/features/store/app-card";
import { StoreToolbar, type StoreFilterOption } from "@/features/store/store-toolbar";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";

const VIEW_STORAGE_KEY = "gerege_cp_apps_view";

type Tab = "local" | "global";

export default function AppStore() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>("local");
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [view, setView] = useState<ViewMode>("grid");

  const filterOptions: StoreFilterOption[] = [
    { value: "all", label: t("cp.apps.filter.all") },
    { value: "console", label: t("cp.apps.kind.console") },
    { value: "organisation", label: t("cp.field.organisation") },
  ];

  return (
    <div className="space-y-6">
      <StoreToolbar
        title={t("cp.apps.title")}
        subtitle={t("cp.apps.subtitle")}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("cp.apps.search_placeholder")}
        filterOptions={filterOptions}
        filterValue={kind}
        onFilterChange={(value) => setKind(value as KindFilter)}
        view={view}
        onViewChange={setView}
        viewStorageKey={VIEW_STORAGE_KEY}
        viewGridLabel={t("app_store.action.view_grid")}
        viewListLabel={t("app_store.action.view_list")}
      />
      <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
        <TabsList>
          <TabsTrigger value="local">{t("cp.apps.tab.local")}</TabsTrigger>
          <TabsTrigger value="global">{t("cp.apps.tab.global")}</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "local" ? <LocalApps search={search} kind={kind} view={view} /> : <GlobalApps search={search} kind={kind} view={view} />}
    </div>
  );
}

function LocalApps({ search, kind, view }: { search: string; kind: KindFilter; view: ViewMode }) {
  const { t } = useI18n();
  const action = useAction();
  const reloadRail = useReloadConsoleApps();
  const [apps, setApps] = useState<ListedApp[]>([]);
  const [local, setLocal] = useState<StoreApp[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<ListedApp | null>(null);
  // The app whose «Эрх» (who may use it) is open.
  const [audienceFor, setAudienceFor] = useState<StoreApp | null>(null);

  const load = useCallback(async () => {
    try {
      const [listed, picked] = await Promise.all([cp.consoleApps(), cp.localApps()]);
      setApps(listed.apps.filter((app) => !app.builtin));
      setLocal(picked.apps);
    } catch (error) {
      setMessage({ type: "error", text: describeError(error, t) });
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  // The console's name/description are translation keys for the built-in and
  // the core's own apps — the same fields the catalogue's rows already carry
  // as plain text, so one helper reads both.
  const label = (app: ListedApp) => (app.source === "catalog" ? app.name : t(app.name as Parameters<typeof t>[0]));
  const description = (app: ListedApp) =>
    app.source === "catalog" ? app.description : app.description ? t(app.description as Parameters<typeof t>[0]) : "";
  const sourceLabel = (app: ListedApp) => t(`cp.apps.source.${app.source}` as Parameters<typeof t>[0]);
  // Only what an operator added can be taken out; the rest ships in the binary.
  const removable = new Set(local.filter((app) => app.removable).map((app) => app.id));

  function stateBadge(app: { installed: boolean; enabled: boolean }): React.ReactNode {
    if (app.installed && app.enabled) return <Badge tone="success">{t("cp.apps.installed")}</Badge>;
    if (app.installed) return <Badge tone="warning">{t("cp.apps.disabled")}</Badge>;
    return <Badge tone="neutral">{t("cp.apps.available")}</Badge>;
  }

  const versionChip = (app: { version: string }) => (
    <span className="text-xs bg-surface-2 text-muted font-semibold px-2 py-0.5 rounded">v{app.version}</span>
  );

  const primaryButton =
    "bg-accent hover:bg-accent-hover text-on-accent font-medium text-sm py-2 px-4 rounded-lg flex items-center justify-center space-x-2 whitespace-nowrap transition disabled:opacity-50";
  // Icon only: the word made the row wrap on a card. The name lives in the
  // accessible label and the tooltip; the reason dialog names the action again.
  const dangerIconButton =
    "shrink-0 bg-danger-solid hover:bg-danger-hover text-on-danger rounded-lg p-2 flex items-center justify-center transition border border-danger-solid";
  const toggleButton = (enabled: boolean) =>
    `font-medium text-sm py-2 px-4 rounded-lg flex items-center justify-center space-x-2 whitespace-nowrap transition border ${
      enabled
        ? "bg-surface hover:bg-danger-soft text-danger border-danger-border"
        : "bg-success-solid hover:bg-success-hover text-on-success border-success-solid"
    }`;

  const runFor =
    (appLabel: string) =>
    (title: string, detail: string, perform: () => Promise<unknown>, successText: string, danger = false) =>
      action.run({
        title: `${title}: ${appLabel}`,
        detail,
        // A failure here already shows inside the dialog itself (that is
        // what `useAction` is for); the page's own banner is only for the
        // load and for success, matching the other /cp screens.
        perform,
        onDone: () => {
          setMessage({ type: "success", text: successText });
          void load();
          // The rail is the console frame's; without this an installed app
          // only appears, and a disabled one only leaves, on the next reload.
          void reloadRail();
        },
        danger,
      });

  const removeButton = (id: string, appLabel: string) => (
    <Button
      type="button"
      variant="outline"
      leadingIcon={<MinusCircle />}
      onClick={() =>
        runFor(appLabel)(
          t("cp.apps.local.remove"),
          t("cp.apps.local.remove_detail"),
          () => cp.removeLocalApp(id),
          t("cp.apps.message.removed", { app: appLabel }),
          true,
        )
      }
    >
      {t("cp.apps.local.remove")}
    </Button>
  );

  function actionsFor(app: ListedApp, mode: ViewMode): React.ReactNode {
    const width = mode === "grid" ? "flex-1 min-w-0" : "";
    const appLabel = label(app);
    const runAction = runFor(appLabel);
    const remove = removable.has(app.id) && removeButton(app.id, appLabel);

    const historyButton = (
      <Button type="button" variant="outline" className={width} leadingIcon={<History />} onClick={() => setHistoryFor(app)}>
        {t("app_store.action.history")}
      </Button>
    );

    if (!app.runnable)
      return (
        <>
          <span className="text-xs text-muted">{t("cp.apps.not_runnable")}</span>
          {remove}
        </>
      );

    if (!app.installed) {
      return (
        <>
          {historyButton}
          {remove}
          <button
            type="button"
            className={`${width} ${primaryButton}`}
            onClick={() =>
              runAction(
                t("cp.action.install"),
                t("cp.apps.install_detail"),
                () => cp.installApp(app.id),
                t("cp.apps.message.installed", { app: appLabel }),
              )
            }
          >
            <Download className="w-4 h-4" />
            <span>{t("cp.action.install")}</span>
          </button>
        </>
      );
    }

    return (
      <>
        {historyButton}
        {remove}
        {app.installed_version !== app.version && (
          <button
            type="button"
            className={`${width} ${primaryButton}`}
            onClick={() =>
              runAction(
                t("cp.action.upgrade"),
                `${app.installed_version} → ${app.version}`,
                () => cp.upgradeApp(app.id),
                t("cp.apps.message.upgraded", { app: appLabel }),
              )
            }
          >
            <ArrowUpCircle className="w-4 h-4" />
            <span>{t("cp.action.upgrade")}</span>
          </button>
        )}
        {app.enabled ? (
          <button
            type="button"
            className={`${width} ${toggleButton(true)}`}
            onClick={() =>
              runAction(t("cp.action.disable"), "", () => cp.disableApp(app.id), t("cp.apps.message.disabled", { app: appLabel }))
            }
          >
            <PowerOff className="w-4 h-4" />
            <span>{t("cp.action.disable")}</span>
          </button>
        ) : (
          <button
            type="button"
            className={`${width} ${toggleButton(false)}`}
            onClick={() =>
              runAction(t("cp.action.enable"), "", () => cp.enableApp(app.id), t("cp.apps.message.enabled", { app: appLabel }))
            }
          >
            <Power className="w-4 h-4" />
            <span>{t("cp.action.enable")}</span>
          </button>
        )}
        <button
          type="button"
          className={dangerIconButton}
          title={t("cp.action.uninstall")}
          aria-label={t("cp.action.uninstall")}
          onClick={() =>
            runAction(
              t("cp.action.uninstall"),
              t("cp.apps.uninstall_detail"),
              () => cp.uninstallApp(app.id),
              t("cp.apps.message.uninstalled", { app: appLabel }),
              true,
            )
          }
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </>
    );
  }

  const cards: StoreCard[] = [
    ...(kind === "organisation" ? [] : apps)
      .filter((app) => storeMatch({ name: label(app), description: description(app), kind: "console" }, search, "all"))
      .map((app) => ({
        id: app.id,
        icon: app.icon,
        version: versionChip(app),
        state: stateBadge(app),
        name: label(app),
        category: sourceLabel(app),
        description: description(app),
        actions: (mode: ViewMode) => actionsFor(app, mode),
      })),
    ...local
      .filter((app) => app.kind === "organisation" && storeMatch(app, search, kind))
      .map((app) => ({
        id: app.id,
        icon: "package",
        version: versionChip(app),
        state: (
          <>
            {stateBadge({ installed: app.installed, enabled: app.installed })}
            {app.restricted && <Badge tone="warning">{t("cp.apps.audience.restricted")}</Badge>}
            {app.core && <Badge tone="accent">{t("cp.apps.audience.core")}</Badge>}
          </>
        ),
        name: app.name,
        category: t(kindLabel(app.kind)),
        description: app.description,
        actions: () => (
          <>
            <Button type="button" variant="outline" leadingIcon={<ShieldCheck />} onClick={() => setAudienceFor(app)}>
              {t("cp.apps.audience.button")}
            </Button>
            {app.removable && removeButton(app.id, app.name)}
          </>
        ),
      })),
  ];

  return (
    <>
      {audienceFor && (
        <AppAudienceDialog
          app={audienceFor}
          onClose={() => setAudienceFor(null)}
          onSaved={() => {
            setMessage({ type: "success", text: t("cp.apps.audience.saved", { app: audienceFor.name }) });
            setAudienceFor(null);
            void load();
          }}
        />
      )}
      {historyFor && <ConsoleAppHistory id={historyFor.id} title={label(historyFor)} onClose={() => setHistoryFor(null)} />}

      {message && (
        <Alert variant={message.type === "error" ? "danger" : message.type} onDismiss={() => setMessage(null)} live dismissible>
          {message.text}
        </Alert>
      )}

      <StoreCards cards={cards} view={view} loading={loading} />

      {action.dialog}
    </>
  );
}
