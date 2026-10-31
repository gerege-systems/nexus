"use client";

/**
 * What the organisation's App Store and a person's own (/apps in either
 * workspace) share: the screen — toolbar, search, category filter, grid or
 * list, loading and empty states, the message line — and the parts every card
 * is built from. Each store keeps only what is its own: where its apps come
 * from, what its buttons call, and the odd extra (an organisation's history
 * and release notes, a person's uninstall and «Нээх»).
 */

import React, { useCallback, useEffect, useState } from "react";
import { House, Lock, Power, PowerOff } from "lucide-react";
import { Alert, Badge, Button, Card, EmptyState, Spinner, Tabs, TabsList, TabsTrigger } from "@gerege-systems/ui";
import { loadMe, resetAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n } from "@/shared/i18n";
import type { ViewMode } from "./app-card";
import { StorePhone, type StoreRow } from "./store-phone";
import { StoreToolbar } from "./store-toolbar";

export type StoreMessage = { type: "success" | "error"; text: string };

/** The minimum a store row needs to be searched, filtered and keyed. */
interface Listed {
  id: string;
  category?: string;
  manifest?: { menus?: Array<{ icon?: string }> };
}

/** An app's icon, from its own manifest: the first menu entry names one — the icon the sidebar draws it with too. */
export const appIcon = (app: { manifest?: { menus?: Array<{ icon?: string }> } }) =>
  app.manifest?.menus?.find((m) => m.icon)?.icon || "boxes";

/**
 * A store's list and its actions: the apps read from `load` — again when
 * the language changes, since the server translates the catalogue and `t`
 * changes identity with the locale and nothing else — one action at a time (`busy` is the app's slug),
 * each with its success line or its failure explained, and the list read
 * again after.
 */
export function useStore<T>(load: () => Promise<T[]>) {
  const { t } = useI18n();
  const [apps, setApps] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<StoreMessage | null>(null);
  const reload = useCallback(async () => {
    try {
      setApps((await load()) || []);
    } catch (err) {
      setMessage({ type: "error", text: describeError(err, t, t("app_store.message.load_failed")) });
    } finally {
      setLoading(false);
    }
  }, [load, t]);
  useEffect(() => {
    setLoading(true);
    void reload();
  }, [reload]);
  const act = async (slug: string, run: () => Promise<unknown>, ok: string, failed: string) => {
    setBusy(slug);
    setMessage(null);
    try {
      await run();
      setMessage({ type: "success", text: ok });
      await reload();
    } catch (err) {
      setMessage({ type: "error", text: describeError(err, t, failed) });
    } finally {
      setBusy(null);
    }
  };
  return { apps, loading, busy, message, dismiss: () => setMessage(null), act };
}

/** «Локал»: what this deployment offers; «Глобал»: the whole catalogue, what is not local marked so. */
export type StoreScope = "local" | "global";
export function ScopeTabs({ value, onChange }: { value: StoreScope; onChange: (scope: StoreScope) => void }) {
  const { t } = useI18n();
  return (
    <Tabs value={value} onValueChange={(next) => onChange(next as StoreScope)}>
      <TabsList>
        <TabsTrigger value="local">{t("app_store.tab.local")}</TabsTrigger>
        <TabsTrigger value="global">{t("app_store.tab.global")}</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}

/** The version chip: `current`, or the one installed and the one on offer when an update waits. */
export function VersionChip({
  current,
  installed,
  latest,
  update,
}: {
  current?: string;
  installed?: string;
  latest?: string;
  update: boolean;
}) {
  const { t } = useI18n();
  if (!latest) return null;
  return (
    <Badge
      variant="subtle"
      tone="neutral"
      title={
        update
          ? `${t("app_store.field.installed_version")}: ${installed} · ${t("app_store.field.latest_version")}: ${latest}`
          : `${t("app_store.field.latest_version")}: ${latest}`
      }
    >
      {update ? `v${installed} → v${latest}` : `v${current ?? latest}`}
    </Badge>
  );
}

/** Installed and on or off, and an update waiting; a core app (backend appinstall.CoreApps) says so instead. */
export function StateBadges({
  installed,
  enabled,
  update,
  core,
}: {
  installed: boolean;
  enabled: boolean;
  update: boolean;
  core?: boolean;
}) {
  const { t } = useI18n();
  if (!installed) return null;
  return (
    <>
      {update ? (
        <Badge variant="subtle" tone="accent">
          {t("app_store.state.update_available")}
        </Badge>
      ) : null}
      {core ? (
        <Badge variant="subtle" tone="accent" dot>
          {t("app_store.state.core_app")}
        </Badge>
      ) : (
        <Badge variant="subtle" tone={enabled ? "success" : "warning"} dot>
          {enabled ? t("app_store.state.installed") : t("app_store.state.disabled")}
        </Badge>
      )}
    </>
  );
}

/**
 * Said out loud, because an app in this list looks exactly like one every
 * platform can get: it arrived by arrangement, and the platform next door
 * does not see it.
 */
export function PrivateBadge({ visibility }: { visibility?: string }) {
  const { t } = useI18n();
  if (visibility !== "private") return null;
  return (
    <Badge variant="outline" tone="warning" icon={<Lock />}>
      {t("app_store.label.private")}
    </Badge>
  );
}

/** «Шаардлага:» — what the app needs installed first, or nothing. */
export function requirementsOf(dependencies: Array<{ id: string }> | undefined, label: string) {
  if (!dependencies?.length) return undefined;
  return (
    <>
      <span className="font-semibold text-foreground">{label}</span>
      {dependencies.map((d) => d.id.replace("io.gerege.nexus.", "")).join(", ")}
    </>
  );
}

/**
 * The workspace's landing app — where a switch into it opens
 * (src/shell/workspace-landing.ts). Undefined until /me has answered.
 */
export function useLanding() {
  const [landing, setLanding] = useState<string>();
  useEffect(() => {
    void loadMe()
      .then((me) => setLanding(me.landing_app || ""))
      .catch(() => undefined);
  }, []);
  const choose = async (appID: string) => {
    await api.setLanding(appID);
    resetAccess();
    setLanding(appID);
  };
  return { landing, choose };
}

/** Marks an enabled app as where this workspace opens, or says it already is. */
export function LandingButton({
  appID,
  landing,
  busy,
  mode,
  onChoose,
}: {
  appID: string;
  landing?: string;
  busy: boolean;
  mode: ViewMode;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  if (landing === undefined) return null;
  if (landing === appID)
    return (
      <Badge tone="accent" className="shrink-0">
        {t("app_store.state.landing")}
      </Badge>
    );
  return (
    <Button variant="outline" loading={busy} leadingIcon={<House />} onClick={onChoose} className={mode === "grid" ? "w-full" : ""}>
      {t("app_store.action.make_landing")}
    </Button>
  );
}

/** Switching an installed app off or back on. */
export function ToggleButton({ enabled, busy, mode, onClick }: { enabled: boolean; busy: boolean; mode: ViewMode; onClick: () => void }) {
  const { t } = useI18n();
  return (
    <Button
      variant="outline"
      loading={busy}
      leadingIcon={enabled ? <PowerOff /> : <Power />}
      onClick={onClick}
      className={`${mode === "grid" ? "w-full" : ""} ${enabled ? "border-danger-border text-danger hover:bg-danger-soft" : "border-success-border text-success hover:bg-success-soft"}`}
    >
      {enabled ? t("app_store.action.disable") : t("app_store.action.enable")}
    </Button>
  );
}

/**
 * The screen: the toolbar over the cards, searched by `text`, filtered by
 * category (a category that is gone — the catalogue was read again in another
 * language — falls back to all), in the remembered view.
 */
export function StoreScreen<T extends Listed>({
  title,
  subtitle,
  apps,
  loading,
  message,
  onDismiss,
  viewKey,
  text,
  empty,
  card,
  row,
  children,
}: {
  title: string;
  subtitle: string;
  apps: T[];
  loading: boolean;
  message: StoreMessage | null;
  onDismiss: () => void;
  /** Where the chosen view is remembered — each store keeps its own. */
  viewKey: string;
  /** What a search looks in. */
  text: (app: T) => string;
  /** The empty state with nothing to list at all; a search that found nothing says so instead. */
  empty?: string;
  card: (app: T, mode: ViewMode) => React.ReactNode;
  /** What a phone's row says; the row opens `card` in a sheet. */
  row: (app: T) => StoreRow;
  /** Above the cards: a drawer, a dialog. */
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState("All");
  const [view, setView] = useState<ViewMode>("grid");

  const categories = ["All", ...new Set(apps.map((a) => a.category).filter((c): c is string => !!c))];
  const category = categories.includes(picked) ? picked : "All";
  const needle = search.toLowerCase();
  const shown = apps.filter((app) => text(app).toLowerCase().includes(needle) && (category === "All" || app.category === category));
  const options = categories.map((c) => ({ value: c, label: c === "All" ? t("app_store.filter.all") : c }));
  const phone = usePhone();

  if (phone)
    return (
      <StorePhone
        {...{ apps, shown, loading, message, onDismiss, empty, search, category, row, children }}
        onSearch={setSearch}
        categories={options.map((o) => ({ key: o.value, label: o.label }))}
        onCategory={setPicked}
        icon={appIcon}
        card={(app) => card(app, "grid")}
      />
    );

  return (
    <div className="space-y-6">
      <StoreToolbar
        title={title}
        subtitle={subtitle}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("app_store.view.search_placeholder")}
        filterOptions={options}
        filterValue={category}
        onFilterChange={setPicked}
        view={view}
        onViewChange={setView}
        viewStorageKey={viewKey}
        viewGridLabel={t("app_store.action.view_grid")}
        viewListLabel={t("app_store.action.view_list")}
      />
      {children}
      {message ? (
        <Alert variant={message.type === "error" ? "danger" : "success"} live dismissible onDismiss={onDismiss}>
          {message.text}
        </Alert>
      ) : null}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
          <Spinner size="md" decorative /> {t("app_store.message.loading")}
        </div>
      ) : shown.length === 0 ? (
        <EmptyState title={!apps.length && empty ? empty : t("app_store.message.no_match")} className="py-12" />
      ) : view === "list" ? (
        <Card padding="none" className="divide-y divide-line">
          {shown.map((app) => (
            <React.Fragment key={app.id}>{card(app, "list")}</React.Fragment>
          ))}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((app) => (
            <React.Fragment key={app.id}>{card(app, "grid")}</React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
