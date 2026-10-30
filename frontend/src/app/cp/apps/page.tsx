"use client";

/**
 * The console's App Store.
 *
 * It looks and behaves like the organisation's own — the same toolbar, the
 * same cards — because an operator who has used one already knows the other.
 * Three kinds of row: the one built-in (this store itself, always here, never
 * changeable — it is where everything else comes back from), the core's own
 * installable apps (Profile, Platform, Organisations, Ops — versioned like a
 * catalogue app but offered by the core itself), and the catalogue's, which
 * this deployment's binary may or may not carry.
 */

import React, { useCallback, useEffect, useState } from "react";
import { ArrowUpCircle, Download, History, Power, PowerOff, Trash2 } from "lucide-react";

import { useAction } from "@/features/console/action";
import { useReloadConsoleApps } from "@/features/console/console";
import ConsoleAppHistory from "@/features/console/console-app-history";
import { AppCard, type ViewMode } from "@/features/store/app-card";
import { StoreToolbar, type StoreFilterOption } from "@/features/store/store-toolbar";
import { cp, type ListedApp } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { Alert, Badge, Button, Spinner } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

const VIEW_STORAGE_KEY = "gerege_cp_apps_view";

type Filter = "all" | "core" | "catalog" | "installed";

export default function AppStore() {
  const { t } = useI18n();
  const action = useAction();
  const reloadRail = useReloadConsoleApps();
  const [apps, setApps] = useState<ListedApp[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [view, setView] = useState<ViewMode>("grid");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [historyFor, setHistoryFor] = useState<ListedApp | null>(null);

  const load = useCallback(async () => {
    try {
      setApps((await cp.consoleApps()).apps);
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

  const filterOptions: StoreFilterOption[] = [
    { value: "all", label: t("cp.apps.filter.all") },
    { value: "core", label: t("cp.apps.filter.core") },
    { value: "catalog", label: t("cp.apps.filter.catalog") },
    { value: "installed", label: t("cp.apps.filter.installed") },
  ];

  const filteredApps = apps.filter((app) => {
    const q = search.toLowerCase();
    const matchesSearch = !q || label(app).toLowerCase().includes(q) || description(app).toLowerCase().includes(q);
    const matchesFilter =
      filter === "all" ||
      (filter === "core" && app.source === "core") ||
      (filter === "catalog" && app.source === "catalog") ||
      (filter === "installed" && app.installed);
    return matchesSearch && matchesFilter;
  });

  function stateBadge(app: ListedApp): React.ReactNode {
    if (app.builtin) return <Badge tone="success">{t("cp.apps.builtin")}</Badge>;
    if (app.installed && app.enabled) return <Badge tone="success">{t("cp.apps.installed")}</Badge>;
    if (app.installed) return <Badge tone="warning">{t("cp.apps.disabled")}</Badge>;
    return <Badge tone="neutral">{t("cp.apps.available")}</Badge>;
  }

  const versionChip = (app: ListedApp) => (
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
      enabled ? "bg-surface hover:bg-danger-soft text-danger border-danger-border" : "bg-success-solid hover:bg-success-hover text-on-success border-success-solid"
    }`;

  function actionsFor(app: ListedApp, mode: ViewMode): React.ReactNode {
    const width = mode === "grid" ? "flex-1 min-w-0" : "";
    const appLabel = label(app);

    const runAction = (
      title: string,
      detail: string,
      perform: () => Promise<unknown>,
      successText: string,
      danger = false,
    ) =>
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

    if (app.builtin) return null;

    const historyButton = (
      <Button type="button" variant="outline" className={width} leadingIcon={<History />} onClick={() => setHistoryFor(app)}>
        {t("app_store.action.history")}
      </Button>
    );

    if (!app.runnable) return <span className="text-xs text-muted">{t("cp.apps.not_runnable")}</span>;

    if (!app.installed) {
      return (
        <>
          {historyButton}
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

  return (
    <div className="space-y-6">
      <StoreToolbar
        title={t("cp.apps.title")}
        subtitle={t("cp.apps.subtitle")}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("cp.apps.search_placeholder")}
        filterOptions={filterOptions}
        filterValue={filter}
        onFilterChange={(value) => setFilter(value as Filter)}
        view={view}
        onViewChange={setView}
        viewStorageKey={VIEW_STORAGE_KEY}
        viewGridLabel={t("app_store.action.view_grid")}
        viewListLabel={t("app_store.action.view_list")}
      />

      {historyFor && (
        <ConsoleAppHistory id={historyFor.id} title={label(historyFor)} onClose={() => setHistoryFor(null)} />
      )}

      {message && <Alert variant={message.type === "error" ? "danger" : message.type} onDismiss={() => setMessage(null)} live dismissible>{message.text}</Alert>}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
          <Spinner size="md" decorative />
          {t("app_store.message.loading")}
        </div>
      ) : filteredApps.length === 0 ? (
        <div className="py-12 text-center text-muted text-sm">{t("cp.apps.empty")}</div>
      ) : view === "list" ? (
        <div className="bg-surface border border-line rounded-lg divide-y divide-line">
          {filteredApps.map((app) => (
            <AppCard
              key={app.id}
              mode="list"
              icon={app.icon}
              version={versionChip(app)}
              state={stateBadge(app)}
              name={label(app)}
              category={sourceLabel(app)}
              description={description(app)}
              actions={actionsFor(app, "list")}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredApps.map((app) => (
            <AppCard
              key={app.id}
              mode="grid"
              icon={app.icon}
              version={versionChip(app)}
              state={stateBadge(app)}
              name={label(app)}
              category={sourceLabel(app)}
              description={description(app)}
              actions={actionsFor(app, "grid")}
            />
          ))}
        </div>
      )}

      {action.dialog}
    </div>
  );
}
