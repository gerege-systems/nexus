"use client";

/**
 * A person's own App Store — /apps in a home.
 *
 * The same catalogue the organisation's store reads, filtered server-side to
 * the person surface and installed against this account rather than a tenant
 * (backend/internal/workspace/appinstall/person_store.go). The screen and the
 * card parts are the organisation store's (src/features/store/StoreScreen);
 * only uninstall — an organisation's apps are never one person's to remove —
 * and «Нээх» into the app's own screen (src/shared/person-screens) are its own.
 * Brought back from the screen 149f9050 removed when nothing real was offered
 * here; a distribution's person apps are.
 */

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { ArrowUpCircle, Download, ExternalLink, Trash2 } from "lucide-react";
import { Button, ConfirmationDialog, IconButton } from "@gerege-systems/ui";
import { api, type PersonApp } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { PERSON_SCREENS } from "@/shared/person-screens";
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

// ponytail: plain inequality, not semver-aware; the upgrade endpoint refuses a
// no-op move (ErrAlreadyCurrent), so a false positive costs a 409, not a wrong upgrade.
const updateAvailable = (app: PersonApp) =>
  app.installed && !!app.installed_version && !!app.version && app.installed_version !== app.version;

const VIEW_STORAGE_KEY = "gerege_person_apps_view";

export default function PersonStore() {
  const { t, locale } = useI18n();
  const [scope, setScope] = useState<StoreScope>("local");
  const load = useCallback(() => api.listPersonApps(scope === "global" ? "global" : undefined), [scope]);
  const { apps, loading, busy, message, dismiss, act } = useStore(load);
  const [uninstalling, setUninstalling] = useState<PersonApp | null>(null);
  const { landing, choose } = useLanding();

  const nameOf = (app: PersonApp) => app.translations?.[locale]?.name || app.name;
  const descriptionOf = (app: PersonApp) => app.translations?.[locale]?.description || app.description || "";

  const actions = (app: PersonApp, mode: ViewMode) => {
    const width = mode === "grid" ? "w-full" : "";
    const working = busy === app.slug;
    const named = { app: nameOf(app) };
    if (!app.installed && app.local === false) return <span className="text-xs text-muted">{t("app_store.state.not_local")}</span>;
    if (!app.runnable) return <span className="text-xs text-muted">{t("person_apps.state.not_runnable")}</span>;
    if (!app.installed) {
      return (
        <Button
          className={width}
          loading={working}
          leadingIcon={<Download />}
          onClick={() =>
            act(
              app.slug,
              () => api.installPersonApp(app.slug),
              t("app_store.message.install_succeeded", named),
              t("app_store.message.install_failed", named),
            )
          }
        >
          {working ? t("app_store.message.installing") : t("app_store.action.install")}
        </Button>
      );
    }
    const screen = PERSON_SCREENS[app.slug];
    return (
      <>
        {app.enabled && screen ? (
          <Button asChild className={width} leadingIcon={<ExternalLink />}>
            <Link href={screen}>{t("person_apps.action.open")}</Link>
          </Button>
        ) : null}
        {app.enabled && screen ? (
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
        {updateAvailable(app) ? (
          <Button
            className={width}
            loading={working}
            leadingIcon={<ArrowUpCircle />}
            onClick={() =>
              act(
                app.slug,
                () => api.upgradePersonApp(app.slug),
                t("app_store.message.update_succeeded", { ...named, version: app.version ?? "" }),
                t("app_store.message.update_failed", named),
              )
            }
          >
            {working ? t("app_store.message.updating") : t("app_store.action.update")}
          </Button>
        ) : null}
        {app.core ? null : (
          <>
            <ToggleButton
              enabled={app.enabled}
              busy={working}
              mode={mode}
              onClick={() =>
                app.enabled
                  ? act(
                      app.slug,
                      () => api.disablePersonApp(app.slug),
                      t("app_store.message.disabled", named),
                      t("app_store.message.action_failed"),
                    )
                  : act(
                      app.slug,
                      () => api.enablePersonApp(app.slug),
                      t("app_store.message.enabled", named),
                      t("app_store.message.action_failed"),
                    )
              }
            />
            <IconButton
              variant="destructive"
              className="shrink-0"
              disabled={working}
              title={t("person_apps.action.uninstall")}
              aria-label={t("person_apps.action.uninstall")}
              icon={<Trash2 />}
              onClick={() => setUninstalling(app)}
            />
          </>
        )}
      </>
    );
  };

  return (
    <StoreScreen
      title={t("person_apps.view.title")}
      subtitle={t("person_apps.view.subtitle")}
      apps={apps}
      loading={loading}
      message={message}
      onDismiss={dismiss}
      viewKey={VIEW_STORAGE_KEY}
      text={(app) => `${nameOf(app)} ${descriptionOf(app)}`}
      empty={t("person_apps.message.none")}
      row={(app) => ({ name: nameOf(app), description: descriptionOf(app), installed: app.installed, enabled: app.enabled })}
      card={(app, mode) => (
        <AppCard
          mode={mode}
          icon={appIcon(app)}
          version={<VersionChip installed={app.installed_version} latest={app.version} update={updateAvailable(app)} />}
          state={<StateBadges installed={app.installed} enabled={app.enabled} update={updateAvailable(app)} core={app.core} />}
          name={nameOf(app)}
          listBadge={<PrivateBadge visibility={app.visibility} />}
          category={app.category}
          description={descriptionOf(app)}
          requirements={requirementsOf(app.manifest?.dependencies, t("app_store.field.requires"))}
          actions={actions(app, mode)}
        />
      )}
    >
      <ScopeTabs value={scope} onChange={setScope} />
      {uninstalling ? (
        <ConfirmationDialog
          open
          title={nameOf(uninstalling)}
          description={t("person_apps.confirm.uninstall", { app: nameOf(uninstalling) })}
          confirmLabel={t("person_apps.action.uninstall")}
          confirmVariant="destructive"
          cancelLabel={t("base.action.cancel")}
          onOpenChange={(open) => {
            if (!open) setUninstalling(null);
          }}
          onConfirm={() => {
            const app = uninstalling;
            setUninstalling(null);
            const named = { app: nameOf(app) };
            void act(
              app.slug,
              () => api.uninstallPersonApp(app.slug),
              t("person_apps.message.uninstalled", named),
              t("person_apps.message.uninstall_failed", named),
            );
          }}
        />
      ) : null}
    </StoreScreen>
  );
}
