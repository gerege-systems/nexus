"use client";

import React, { useCallback, useState } from "react";
import { ArrowUpCircle, Download, History, Sparkles } from "lucide-react";
import { Badge, Button } from "@gerege-systems/ui";
import { api, type ManifestReleaseNotes, type ReleaseKind } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import AppHistory from "@/shell/app-history";
import { AppCard, type ViewMode } from "./app-card";
import {
  LandingButton,
  ScopeTabs,
  type StoreScope,
  PrivateBadge,
  StateBadges,
  StoreScreen,
  ToggleButton,
  VersionChip,
  appIcon,
  requirementsOf,
  useLanding,
  useStore,
} from "./store-screen";

interface AppItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon_url: string;
  category: string;
  // "public" or "private". A private app is one the registry offers to named
  // platforms only; seeing it here means this deployment is one of them.
  visibility?: string;
  version: string;
  installed: boolean;
  enabled: boolean;
  installed_version?: string;
  latest_version: string;
  update_available: boolean;
  local?: boolean;
  /** A platform's core app: every organisation's, not its to switch off. */
  core?: boolean;
  manifest: {
    dependencies?: Array<{ id: string; version_constraint: string }>;
    // What the app registers in the sidebar. Read here for the first entry's
    // icon, which is the app's own answer to what it looks like.
    menus?: Array<{ icon?: string }>;
    // The chronicle entry for the version being offered. Its summary is the
    // one sentence that makes an update a decision rather than a badge.
    release_notes?: ManifestReleaseNotes;
  };
}

/**
 * How a release reads at a glance.
 *
 * Only breaking and security get a colour. An update that changes how the app
 * behaves, or that closes a hole, is one somebody has to plan around; a feature
 * or a fix is one they can take on a Tuesday. Colouring all five would say
 * nothing — everything urgent means nothing is.
 */
const releaseTone: Partial<Record<NonNullable<ReleaseKind>, "danger" | "warning">> = {
  breaking: "danger",
  security: "warning",
};
const VIEW_STORAGE_KEY = "gerege_apps_view";

/** An organisation's App Store (/apps), its business modules (an administrator's). */
export function OrganisationStore() {
  const { t, locale } = useI18n();
  // Which app's timeline is open, by slug. Null is closed.
  const [historyFor, setHistoryFor] = useState<string | null>(null);
  const [scope, setScope] = useState<StoreScope>("local");
  const load = useCallback(() => api.getStoreApps(scope === "global" ? "global" : undefined) as Promise<AppItem[]>, [scope]);
  const { apps, loading, busy, message, dismiss, act } = useStore(load);
  const { landing, choose } = useLanding();

  /**
   * What the version on offer changed.
   *
   * Shown only where it is actionable: on an installed app with an update
   * waiting. On an app nobody has installed, the latest release note is a
   * fact about a product the reader has never run, and it would crowd out the
   * description — which is the sentence that actually helps them decide.
   */
  const releaseNote = (app: AppItem) => {
    const notes = app.manifest.release_notes;
    const summary = notes?.summary;
    if (!app.installed || !app.update_available || !summary) return null;
    // The server resolves nothing here — this is the raw manifest — so the
    // fallback is the platform's own: asked-for language, then the source, then
    // English. A note reaching this point always has mn and en.
    const line = summary[locale] || summary.mn || summary.en;
    if (!line) return null;
    const tone = notes?.kind ? releaseTone[notes.kind] : undefined;
    const kindLabel =
      notes?.kind === "breaking"
        ? t("app_store.release_kind.breaking")
        : notes?.kind === "security"
          ? t("app_store.release_kind.security")
          : "";
    return (
      <p className="mt-1 flex items-start gap-1.5 text-xs text-muted">
        <Sparkles className="mt-px h-3.5 w-3.5 shrink-0 text-accent" />
        <span className="min-w-0">
          <span className="font-semibold text-foreground">{t("app_store.field.whats_new")}</span> {line}
          {tone && kindLabel ? (
            <Badge variant="outline" tone={tone} className="ms-1.5">
              {kindLabel}
            </Badge>
          ) : null}
        </span>
      </p>
    );
  };

  // In a card the buttons fill the width and sit under a rule; in a row they
  // are as wide as their words and sit at the end of the line. The wrapper is
  // `AppCard`'s to draw; this returns only the buttons.
  const actions = (app: AppItem, mode: ViewMode) => {
    const width = mode === "grid" ? "w-full" : "";
    const working = busy === app.slug;
    const named = { app: app.name };
    if (!app.installed && app.local === false) return <span className="text-xs text-muted">{t("app_store.state.not_local")}</span>;
    if (!app.installed) {
      return (
        <Button
          className={width}
          loading={working}
          leadingIcon={<Download />}
          onClick={() =>
            act(
              app.slug,
              () => api.installApp(app.slug),
              t("app_store.message.install_succeeded", named),
              t("app_store.message.install_failed", named),
            )
          }
        >
          {working ? t("app_store.message.installing") : t("app_store.action.install")}
        </Button>
      );
    }
    return (
      <>
        {/* Offered only on an installed app: a history is the publisher's
            releases interleaved with this organisation's dealings, and an
            app nobody has installed has only the first half — which the
            card's release note already shows. */}
        {app.enabled ? (
          <LandingButton
            appID={app.id}
            landing={landing}
            busy={working}
            mode={mode}
            onChoose={() =>
              act(app.slug, () => choose(app.id), t("app_store.message.landing_set", named), t("app_store.message.action_failed"))
            }
          />
        ) : null}
        <Button variant="outline" className={width} leadingIcon={<History />} onClick={() => setHistoryFor(app.slug)}>
          {t("app_store.action.history")}
        </Button>
        {/* Its own button rather than a second meaning for Install: the
            server refuses an upgrade with nothing to move to (409). It sits
            beside enable/disable, so an app deliberately switched off can
            still be brought up to date. */}
        {app.update_available ? (
          <Button
            className={width}
            loading={working}
            leadingIcon={<ArrowUpCircle />}
            onClick={() =>
              act(
                app.slug,
                () => api.upgradeApp(app.slug),
                t("app_store.message.update_succeeded", { ...named, version: app.latest_version }),
                t("app_store.message.update_failed", named),
              )
            }
          >
            {working ? t("app_store.message.updating") : t("app_store.action.update")}
          </Button>
        ) : null}
        {app.core ? null : (
          <ToggleButton
            enabled={app.enabled}
            busy={working}
            mode={mode}
            onClick={() =>
              app.enabled
                ? act(
                    app.slug,
                    () => api.disableApp(app.slug),
                    t("app_store.message.disabled", named),
                    t("app_store.message.action_failed"),
                  )
                : act(app.slug, () => api.enableApp(app.slug), t("app_store.message.enabled", named), t("app_store.message.action_failed"))
            }
          />
        )}
      </>
    );
  };

  return (
    <StoreScreen
      title={t("app_store.view.title")}
      subtitle={t("app_store.view.subtitle")}
      apps={apps}
      loading={loading}
      message={message}
      onDismiss={dismiss}
      viewKey={VIEW_STORAGE_KEY}
      text={(app) => `${app.name} ${app.description}`}
      row={(app) => app}
      card={(app, mode) => (
        <AppCard
          mode={mode}
          icon={appIcon(app)}
          version={
            <VersionChip
              current={app.version}
              installed={app.installed_version}
              latest={app.latest_version}
              update={app.update_available}
            />
          }
          state={<StateBadges installed={app.installed} enabled={app.enabled} update={app.update_available} core={app.core} />}
          name={app.name}
          listBadge={<PrivateBadge visibility={app.visibility} />}
          category={app.category}
          description={app.description}
          note={releaseNote(app)}
          requirements={requirementsOf(app.manifest.dependencies, t("app_store.field.requires"))}
          actions={actions(app, mode)}
        />
      )}
    >
      <ScopeTabs value={scope} onChange={setScope} />
      {historyFor ? <AppHistory slug={historyFor} onClose={() => setHistoryFor(null)} /> : null}
    </StoreScreen>
  );
}
