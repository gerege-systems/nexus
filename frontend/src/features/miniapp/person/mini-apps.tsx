"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Card, EmptyState, ErrorState, Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { LayoutGrid, Wrench, X } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { errorStatus } from "@/shared/api/error";
import { api } from "@/shell/api";
import { miniappApi, type PublicApp } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi, type PersonLayout } from "@/features/miniapp/api/miniapp-console";
import { useSheetHost, useTabDirection } from "@/shared/motion";
import { AppIcon, appearing } from "../parts";
import { describeMiniappError } from "../form";
import { AppSheet } from "./app-sheet";
import { LayoutView } from "../layout-view";

/** The catalogue slug the mini app platform is installed under, for the person's own install. */
export const MINIAPP_SLUG = "miniapp";

const TABS = ["all", "connected"] as const;
// With a published home-screen layout, the launcher opens on it.
const HOME_TABS = ["home", "all", "connected"] as const;
type Tab = (typeof HOME_TABS)[number];

/** Whether the module answered with a home screen the operator curated (not the default one). */
const curated = (layout: PersonLayout | null): layout is PersonLayout =>
  !!layout && !layout.default && typeof layout.version === "number" && layout.sections.length > 0;

/** The person's own copy of `app` everywhere it appears in the home screen. */
function patchLayout(layout: PersonLayout | null, app: PublicApp): PersonLayout | null {
  if (!layout) return layout;
  return {
    ...layout,
    sections: layout.sections.map((s) => (s.apps ? { ...s, apps: s.apps.map((a) => (a.slug === app.slug ? app : a)) } : s)),
  };
}

type Phase =
  | { kind: "loading" }
  | { kind: "ready" }
  // 503: the module is switched off on this deployment.
  | { kind: "off" }
  // 403 from the person gate: the platform is not installed for this person.
  | { kind: "not_installed" }
  | { kind: "error"; message: string };

/**
 * A person's mini apps: every approved app this deployment offers, the
 * person's own drafts when they develop one, and opening them.
 *
 * Opening is the host's job, never the mini app's: an app that asks for
 * something personal is asked about here, in this shell's own sheet, before
 * it opens — an app could draw a consent screen that lies. The app itself
 * opens in a new browsing context with a one-time code on its entry URL; its
 * backend redeems the code with its own secret, and learns only what the
 * person agreed to.
 */
export function MiniApps() {
  const { t } = useI18n();
  const brand = useBrand();
  const host = useSheetHost();
  const [phase, setPhase] = useState<Phase>({ kind: "loading" });
  const [apps, setApps] = useState<PublicApp[]>([]);
  const [home, setHome] = useState<PersonLayout | null>(null);
  // null: not chosen yet — the home screen when there is one, else everything.
  const [chosen, setChosen] = useState<Tab | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const [selected, setSelected] = useState<PublicApp | null>(null);
  const [installing, setInstalling] = useState(false);
  const hasHome = curated(home);
  const tabs: readonly Tab[] = hasHome ? HOME_TABS : TABS;
  const tab: Tab = chosen && tabs.includes(chosen) ? chosen : hasHome ? "home" : "all";
  const direction = useTabDirection(tabs, tab);

  const load = useCallback(async () => {
    try {
      // The layout is the module's 1.2.0; an older module (404) or any other
      // failure leaves the launcher as it always was — the list.
      const [answer, layout] = await Promise.all([miniappApi.personApps(), loadHome()]);
      setApps(answer.apps || []);
      setHome(layout);
      setPhase({ kind: "ready" });
    } catch (err) {
      const status = errorStatus(err);
      if (status === 503) setPhase({ kind: "off" });
      else if (status === 403) setPhase({ kind: "not_installed" });
      else setPhase({ kind: "error", message: describeMiniappError(err, t) });
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  async function install() {
    setInstalling(true);
    try {
      await api.installPersonApp(MINIAPP_SLUG);
      setPhase({ kind: "loading" });
      await load();
    } catch (err) {
      setPhase({ kind: "error", message: describeMiniappError(err, t) });
    } finally {
      setInstalling(false);
    }
  }

  function changed(app: PublicApp) {
    setApps((current) => current.map((candidate) => (candidate.slug === app.slug ? app : candidate)));
    setHome((current) => patchLayout(current, app));
    setSelected((current) => (current && current.slug === app.slug ? app : current));
  }

  const header = (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
        <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-xl" />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-semibold text-foreground">{t("miniapp.person.title")}</h1>
          <p className="truncate text-sm text-muted">{t("miniapp.person.subtitle")}</p>
        </div>
      </div>
    </header>
  );

  if (phase.kind === "loading") {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6" role="status" aria-label={t("base.message.loading")}>
        {header}
        <Skeleton className="h-10 w-56 rounded-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} variant="card" className="h-40" />
          ))}
        </div>
      </div>
    );
  }

  if (phase.kind !== "ready") {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-6">
        {header}
        {phase.kind === "off" ? (
          <EmptyState
            className="motion-appear rounded-xl border border-line bg-surface py-16"
            icon={<LayoutGrid />}
            title={t("miniapp.state.off_title")}
            description={t("miniapp.person.off_body")}
          />
        ) : phase.kind === "not_installed" ? (
          <EmptyState
            className="motion-appear rounded-xl border border-line bg-surface py-16"
            icon={<LayoutGrid />}
            title={t("miniapp.person.not_installed_title")}
            description={t("miniapp.person.not_installed_body")}
            action={
              <Button variant="primary" loading={installing} onClick={() => void install()}>
                {t("miniapp.person.turn_on")}
              </Button>
            }
          />
        ) : (
          <ErrorState variant="generic" description={phase.kind === "error" ? phase.message : undefined} onRetry={() => void load()} />
        )}
      </div>
    );
  }

  const shown =
    tab === "connected" ? apps.filter((app) => app.connected) : category ? apps.filter((app) => app.category === category) : apps;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6" {...host}>
      {header}
      {apps.length === 0 ? (
        <EmptyState
          className="motion-appear rounded-xl border border-line bg-surface py-16"
          icon={<LayoutGrid />}
          title={t("miniapp.person.empty_title")}
          description={t("miniapp.person.empty_body")}
        />
      ) : (
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setChosen(value as Tab);
            setCategory(null);
          }}
        >
          <TabsList variant="pills" aria-label={t("miniapp.person.title")}>
            {tabs.map((value) => (
              <TabsTrigger key={value} value={value} className="motion-press">
                {t(`miniapp.person.tab_${value}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value={tab} key={tab} className="motion-tab mt-4" data-direction={direction}>
            {tab === "home" && hasHome ? (
              <LayoutView
                sections={home.sections}
                onOpen={setSelected}
                onCategory={(code) => {
                  setChosen("all");
                  setCategory(code);
                }}
              />
            ) : (
              <>
                {category && tab === "all" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mb-4"
                    trailingIcon={<X aria-hidden />}
                    onClick={() => setCategory(null)}
                    aria-label={t("miniapp.person.clear_category", { name: t(`miniapp.category.${category}`) })}
                  >
                    {t(`miniapp.category.${category}`)}
                  </Button>
                ) : null}
                {shown.length === 0 ? (
                  <EmptyState
                    className="rounded-xl border border-line bg-surface py-12"
                    icon={<LayoutGrid />}
                    title={tab === "connected" ? t("miniapp.person.none_connected") : t("miniapp.person.none_in_category")}
                  />
                ) : (
                  <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {shown.map((app, i) => (
                      <li key={app.slug} {...appearing(i)}>
                        <Tile app={app} onOpen={() => setSelected(app)} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      )}

      <AppSheet app={selected} onClose={() => setSelected(null)} onChange={changed} />
    </div>
  );
}

/** One app, as a card that opens into its sheet. Its colour is the developer's own. */
function Tile({ app, onOpen }: { app: PublicApp; onOpen: () => void }) {
  const { t } = useI18n();
  const maintenance = app.status === "maintenance";
  return (
    <Card variant="interactive" padding="none" asChild>
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("miniapp.person.open_details", { name: app.name })}
        className={cn(
          "motion-press flex h-full w-full flex-col gap-4 overflow-hidden p-5 text-start focus-visible:outline-2 focus-visible:outline-offset-2",
          maintenance && "opacity-75",
        )}
      >
        <span className="flex w-full items-start justify-between gap-3">
          <AppIcon name={app.name} iconUrl={app.icon_url} accent={app.accent_color} size={56} />
          <span className="flex flex-wrap justify-end gap-1.5">
            {app.testing ? (
              <Badge variant="subtle" tone="info">
                {t("miniapp.person.testing")}
              </Badge>
            ) : null}
            {maintenance ? (
              <Badge variant="subtle" tone="warning" icon={<Wrench className="size-3" aria-hidden />}>
                {t("miniapp.status.maintenance")}
              </Badge>
            ) : null}
            {app.connected ? (
              <Badge variant="subtle" tone="success" dot>
                {t("miniapp.person.connected")}
              </Badge>
            ) : null}
          </span>
        </span>
        <span className="min-w-0 space-y-1">
          <span className="block truncate text-base font-semibold text-foreground">{app.name}</span>
          {app.subtitle ? <span className="line-clamp-2 block text-sm text-muted">{app.subtitle}</span> : null}
        </span>
        <span className="mt-auto flex w-full items-center justify-between gap-2 text-xs text-muted">
          <span className="truncate">{app.developer_name || t(`miniapp.category.${app.category}`)}</span>
          <span className="shrink-0 rounded-full border border-line px-2.5 py-0.5">{t(`miniapp.category.${app.category}`)}</span>
        </span>
      </button>
    </Card>
  );
}

/**
 * The person's home screen, or null when the module has none to give: an
 * older module (404), any failure, or an answer that is not a layout — a
 * proxy or a catch-all that answers 200 with something else must leave the
 * launcher as it was, not break it.
 */
async function loadHome(): Promise<PersonLayout | null> {
  try {
    const answer: unknown = await miniappConsoleApi.personLayout("web");
    return isPersonLayout(answer) ? answer : null;
  } catch {
    return null;
  }
}

function isPersonLayout(value: unknown): value is PersonLayout {
  if (!value || typeof value !== "object") return false;
  const sections = (value as { sections?: unknown }).sections;
  return (
    Array.isArray(sections) &&
    sections.every(
      (s) =>
        !!s &&
        typeof s === "object" &&
        typeof (s as { id?: unknown }).id === "string" &&
        typeof (s as { type?: unknown }).type === "string",
    )
  );
}
