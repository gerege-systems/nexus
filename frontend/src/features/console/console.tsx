"use client";

/**
 * The console's frame: who is signed in, and the sign-in form when nobody is.
 *
 * Every /cp page renders inside it, so there is one place that decides whether
 * the operator is signed in and one place that draws the form. A page that made
 * that decision for itself would eventually make it differently.
 *
 * It is built from the design system's shell parts — TopNav, Sidebar, Sheet —
 * in the library's "rail + panel" arrangement: a column of app tiles, beside
 * it the panel of the current app's groups, above the work area the bar with
 * the search and the session. A deployment whose console has a single app
 * (the developer site) has no rail to draw, and gets the library's other
 * arrangement instead: one collapsible sidebar. The console had a chrome of
 * its own for a phase, copied class for class from the workspace's Layout;
 * two shells in one repository is two things to maintain and one of them
 * always falls behind. This file was that one.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { CircleUser, Lock, Mail, ChevronRight, House, Menu as HamburgerIcon, PanelLeft, Search } from "lucide-react";
import {
  Alert,
  Button,
  IconButton,
  Input,
  Sheet,
  SheetContent,
  SheetTitle,
  Sidebar,
  SidebarGroup,
  SidebarItem,
  SidebarSection,
  Spinner,
  TopNav,
  cn,
  useSidebar,
} from "@gerege-systems/ui";

import EIDWidget from "@/features/auth/eid-widget";
import CodeBoxes from "@/features/console/code-boxes";
import ConsoleLanding from "@/features/console/console-landing";
import { describeError } from "@/shared/api/error";
import { consoleAPI, cp, Unauthorized, type ConsoleTile, type Operator } from "@/features/console/api";
import { MenuIcon } from "@/shell/icons";
import UserMenu, { initialsOf } from "@/shell/user-menu";
import { AppRail as ShellRail, BOXED, MenuGroup, ModuleStrip, NavLink, type Tile } from "@/shell/shell-parts";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { api } from "@/shell/api";
import { useDashboardDesign } from "@/shell/theme";

// Drawn once in a deployment's life, so its words and steps stay out of the
// console's own chunk.
const SetupWizard = dynamic(() => import("./setup-wizard"), { ssr: false, loading: () => <Loading /> });

// The console's apps, in the shape the shell draws them: a tile in the rail,
// and under it the groups of destinations its panel shows. Ids are
// translation keys, which are also what the folded set is remembered by — a
// stable string that does not change when the operator changes language.
export interface ConsoleDestination {
  href: string;
  label: string;
  icon: React.ReactNode;
  exact?: boolean;
}
export interface ConsoleSection {
  id: string;
  label?: string;
  items: ConsoleDestination[];
}
export interface ConsoleApp {
  id: string;
  label: string;
  literal?: boolean;
  icon: React.ReactNode;
  sections: ConsoleSection[];
}

/**
 * Who is signed in, and how: the frame is one design drawn for two sessions.
 * The operator console asks /api/platform/v1 and signs in on its own form; the
 * developer site (developer.gerege.mn) asks /api/v1/auth/me and sends a
 * stranger to the platform's eID login. Nothing else about the frame differs.
 */
export interface ConsoleSession {
  me: () => Promise<Operator | null>;
  signOut: () => Promise<void>;
  subtitle: (who: Operator) => string;
  SignIn: React.ComponentType<{ onSignedIn: (who: Operator) => void }>;
  /** Where the account menu's "My account" goes; absent, the console's own /cp/profile. */
  account?: string;
}

// Settings (backend/internal/console/apps/builtin.go) holds the App Store.
// It is not a tile among the apps but the rail's last, pinned to its bottom —
// as the workspace draws its own store — and the panel it opens is its own,
// like any app's.
export const SETTINGS_APP = "nexus.console.settings";
// The core's own apps (backend/internal/console/apps/builtin.go: Platform,
// Ops, Settings) are the console's ground, not apps among the installed ones:
// the classic shell gives them no tile, and the store's group no row.
const CORE_PREFIX = "nexus.console.";
const STORE_GROUP = "cp.group.store";

// The rail is drawn from GET /apps/menus: Platform, Settings and whatever the
// store has installed. When that call fails the console shows the one screen
// it does not need the server to know about — the store, under Settings — so
// an operator can still reach it. Signing out stays in the session menu either
// way.
const FALLBACK: ConsoleTile[] = [
  {
    id: SETTINGS_APP,
    label: "cp.app.settings",
    icon: "settings",
    order: 1000,
    sections: [
      { id: "cp.group.store", label: "cp.group.store", items: [{ href: "/cp/apps", exact: true, label: "cp.apps.title", icon: "store" }] },
    ],
  },
];

// Getting started is Platform's first destination only while the site is
// closed; once it has opened there is nothing left to start, so the entry —
// and its group, empty without it — is dropped.
const START = "/cp/start";
const ALERTS = "/cp/ops/alerts";
function withoutStart(apps: ConsoleApp[], launched: boolean | null): ConsoleApp[] {
  if (launched !== true) return apps;
  return apps.map((app) => ({
    ...app,
    sections: app.sections
      .map((section) => ({ ...section, items: section.items.filter((item) => item.href !== START) }))
      .filter((section) => section.items.length > 0),
  }));
}

function toApp(tile: ConsoleTile): ConsoleApp {
  return {
    id: tile.id,
    label: tile.label,
    literal: tile.literal,
    icon: <MenuIcon name={tile.icon} />,
    sections: (tile.sections ?? []).map((section) => ({
      id: section.id,
      label: section.label,
      items: (section.items ?? []).map((item) => ({
        href: item.href,
        exact: item.exact,
        label: item.label,
        icon: <MenuIcon name={item.icon} />,
      })),
    })),
  };
}

// Which app the operator is in.
//
// The longest matching destination wins, as the workspace's rail decides it:
// "/cp/ops" and "/cp" both prefix-match a route under ops, and a plain
// startsWith would light the console tile on every screen in the deployment.
function appFor(pathname: string, apps: ConsoleApp[]): ConsoleApp {
  let best = apps[0];
  let bestLength = -1;
  for (const app of apps) {
    for (const section of app.sections) {
      for (const item of section.items) {
        const matches = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
        if (matches && item.href.length > bestLength) {
          best = app;
          bestLength = item.href.length;
        }
      }
    }
  }
  return best;
}

// Its own keys, not the workspace's: an operator's folded groups and a tenant
// user's are different opinions that happen to share a browser.
const GROUPS_KEY = "gerege_cp_sidebar_groups";
const PANEL_KEY = "gerege_cp_sidebar_open";

// A literal label is the text to print (a catalogue app's own words); a key
// label is looked up (the built-ins, translated).
type Text = (entry: ConsoleApp, key: string) => string;

interface ConsoleState {
  operator: Operator;
  signOut: () => Promise<void>;
  /** Reads the rail again: the store calls it after installing or switching an app. */
  reloadApps: () => Promise<void>;
  /** Reads again whether the public site is open: getting started calls it after the switch. */
  reloadLaunch: () => Promise<void>;
  /** Reads the signed-in operator again: My account calls it after a rename. */
  reloadOperator: () => Promise<void>;
}

const ConsoleContext = createContext<ConsoleState | null>(null);

// The placeholder for the instant before there is anything else to show: the
// session is still resolving, or the rail is empty and there is no app to
// draw a shell around yet.
function Loading() {
  const { t } = useI18n();
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <Spinner size="lg" tone="neutral" label={t("base.message.loading")} />
    </div>
  );
}

/**
 * useReloadConsoleApps redraws the rail from the server. Outside the frame (a
 * screen rendered on its own in a test) there is no rail and it does nothing.
 */
export function useReloadConsoleApps(): () => Promise<void> {
  return useContext(ConsoleContext)?.reloadApps ?? noReload;
}
const noReload = async () => {};

/** useReloadConsoleLaunch re-reads whether the site is open, for the closed-site banner. */
export function useReloadConsoleLaunch(): () => Promise<void> {
  return useContext(ConsoleContext)?.reloadLaunch ?? noReload;
}

/** useConsole is how a page reaches the signed-in operator. */
export function useConsole(): ConsoleState {
  const state = useContext(ConsoleContext);
  if (!state) throw new Error("useConsole outside the console frame");
  return state;
}

export default function Console({
  children,
  apps,
  home = "/cp",
  session,
}: {
  children: React.ReactNode;
  apps?: ConsoleApp[];
  home?: string;
  session?: ConsoleSession;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const router = useRouter();
  const pathname = usePathname();
  const design = useDashboardDesign();
  const [served, setServed] = useState<ConsoleApp[]>([]);
  // Whether the public site is open; read below, once somebody is signed in.
  const [launched, setLaunched] = useState<boolean | null>(null);
  // The menu's counts: getting started's required steps, and what is alerting.
  const [startSteps, setStartSteps] = useState<{ done: number; total: number } | null>(null);
  const [alerting, setAlerting] = useState(0);
  const rail = useMemo(() => withoutStart(apps ?? served, launched), [apps, served, launched]);
  const maybeApp = rail.length ? appFor(pathname, rail) : undefined;
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  // A fresh deployment: no operator to sign in as yet, so the door is the
  // first-run wizard instead of the form.
  const [setupRequired, setSetupRequired] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  // The button that opens the drawer, so closing it hands focus back there.
  const drawerTrigger = useRef<HTMLButtonElement>(null);

  const text: Text = (entry, key) => (entry.literal ? key : t(key as Parameters<typeof t>[0]));

  // Read after mount: the server has no localStorage, and a first render that
  // disagreed with the browser's would be a hydration mismatch.
  useEffect(() => setPanelOpen(localStorage.getItem(PANEL_KEY) !== "false"), []);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(GROUPS_KEY) || "[]");
      if (Array.isArray(saved)) setClosedGroups(saved.filter((id) => typeof id === "string"));
    } catch {
      /* hand-edited or half-written storage is not worth a crashed shell */
    }
  }, []);

  function setPanel(open: boolean) {
    setPanelOpen(open);
    localStorage.setItem(PANEL_KEY, String(open));
  }
  // Below 1024px the panel is a drawer: one button that means "fold the
  // panel" on a desktop and "slide the drawer" on a phone.
  function togglePanel() {
    if (window.matchMedia("(min-width:1024px)").matches) setPanel(!panelOpen);
    else setMobileOpen((open) => !open);
  }
  function persistGroups(next: string[]) {
    setClosedGroups(next);
    localStorage.setItem(GROUPS_KEY, JSON.stringify(next));
  }
  function toggleGroup(id: string) {
    persistGroups(closedGroups.includes(id) ? closedGroups.filter((x) => x !== id) : [...closedGroups, id]);
  }

  const needle = query.trim().toLocaleLowerCase();
  const results = needle
    ? rail
        .flatMap((entry) =>
          entry.sections.flatMap((section) => section.items.map((item) => ({ ...item, group: section.label ?? section.id, app: entry }))),
        )
        .filter((item) => text(item.app, item.label).toLocaleLowerCase().includes(needle))
        .slice(0, 8)
    : [];
  function go(href: string) {
    router.push(href);
    setQuery("");
  }

  const load = useCallback(async () => {
    try {
      if (session) {
        setOperator(await session.me());
      } else {
        const [me, menus] = await Promise.all([
          cp.me(),
          apps
            ? Promise.resolve(null)
            : cp.consoleAppMenus().catch((error: unknown) => {
                // Not signed in is the ordinary state of the door, not an error to
                // shout about; the session read beside this one reports it.
                if (!(error instanceof Unauthorized)) console.error("control plane: could not read the console's apps", error);
                return null;
              }),
        ]);
        setOperator(me.operator);
        if (!apps) setServed((menus?.apps ?? FALLBACK).map(toApp));
      }
    } catch (error) {
      // Anything other than "not signed in" is still answered with the form:
      // there is nothing else the console can offer, and an error page that
      // cannot be signed in from is a dead end.
      if (!(error instanceof Unauthorized)) {
        console.error("control plane: could not read the session", error);
      }
      setOperator(null);
      if (!session && !apps)
        setSetupRequired(
          await cp.setupStatus().then(
            (s) => s.required,
            () => false,
          ),
        );
    } finally {
      setLoading(false);
    }
  }, [session, apps]);

  useEffect(() => {
    void load();
  }, [load]);

  // Whether the public site is open. Until it is, every screen carries a line
  // pointing at getting started, and the console's front page is getting
  // started: the site opens only once its steps are done (internal/console/launch).
  const reloadLaunch = useCallback(async () => {
    if (apps || session) return;
    try {
      const state = await cp.launch();
      setLaunched(state.launched);
      const required = state.items.filter((item) => item.required);
      setStartSteps({ done: required.filter((item) => item.done).length, total: required.length });
    } catch {
      // Unknown is not closed: no banner and no redirect on a failed read.
    }
  }, [apps, session]);
  useEffect(() => {
    if (operator) void reloadLaunch();
  }, [operator, reloadLaunch]);
  // What is alerting, for the count on its menu row: a minute apart, as the
  // health screen reads it, and only where that row exists (Ops installed).
  const hasAlerts =
    !apps && !session && served.some((entry) => entry.sections.some((section) => section.items.some((item) => item.href === ALERTS)));
  useEffect(() => {
    if (!operator || !hasAlerts) return;
    const read = () =>
      cp.health().then(
        (h) => setAlerting(h.alerts.filter((alert) => !alert.silenced).length),
        () => {},
      );
    void read();
    const timer = setInterval(read, 60_000);
    return () => clearInterval(timer);
  }, [operator, hasAlerts]);
  // Once, on arriving: after that the front page is the Platform tile's own
  // first screen, and an operator who picks it means it.
  const sentToStart = useRef(false);
  useEffect(() => {
    if (launched === null || sentToStart.current) return;
    sentToStart.current = true;
    if (launched === false && pathname === home) router.replace("/cp/start");
  }, [launched, pathname, home, router]);

  const reloadApps = useCallback(async () => {
    if (apps || session) return;
    const menus = await cp.consoleAppMenus().catch(() => null);
    if (menus) setServed(menus.apps.map(toApp));
  }, [apps, session]);

  const signOut = useCallback(async () => {
    try {
      if (session) await session.signOut();
      else await cp.signOut();
    } finally {
      setOperator(null);
    }
  }, [session]);

  // Memoised, or every keystroke in the console search re-rendered every
  // useConsole() consumer through a fresh context value. Before the early
  // returns below, as every hook must be.
  const consoleValue = useMemo(
    () => ({ operator: operator as Operator, signOut, reloadApps, reloadLaunch, reloadOperator: load }),
    [operator, signOut, reloadApps, reloadLaunch, load],
  );

  // The same-device return (app/cp/eid/callback) finishes the session the
  // console started; the sign-in screen would start another.
  if (pathname === "/cp/eid/callback") return <>{children}</>;

  if (loading) return <Loading />;

  if (!operator) {
    if (setupRequired) return <SetupWizard onDone={() => setSetupRequired(false)} />;
    const Form = session ? session.SignIn : ConsoleSignIn;
    return (
      <Form
        onSignedIn={(who) => {
          setOperator(who);
          void load();
        }}
      />
    );
  }

  // The rail is only ever empty for the instant before `load()` resolves —
  // covered by the loading screen above — unless the served menus themselves
  // came back with nothing in them; either way this is the same placeholder
  // rather than a crash reaching into `app.sections` below.
  if (!maybeApp) return <Loading />;
  const app = maybeApp;

  // One app is a sidebar; more than one is a rail of tiles and a panel.
  const single = rail.length === 1;
  const appLabel = text(app, app.label);
  // The search over every destination; both designs carry it in their bar.
  const searchBox = (
    <div className="relative hidden md:block">
      <Input
        type="search"
        size="sm"
        label={t("base.action.search")}
        hideLabel
        placeholder={t("web.view.search_placeholder")}
        prefix={<Search className="size-4" aria-hidden />}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && results[0]) go(results[0].href);
        }}
        clearable
        onClear={() => setQuery("")}
      />
      {results.length > 0 && (
        <div className="absolute inset-x-0 top-full z-dropdown mt-1 rounded-lg border border-border bg-popover p-1 shadow-md">
          {results.map((item) => (
            <button
              key={item.href}
              type="button"
              onClick={() => go(item.href)}
              className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-start outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="shrink-0 text-accent [&_svg]:size-4">{item.icon}</span>
              <span className="min-w-0">
                <strong className="block truncate text-sm font-medium text-foreground">{text(item.app, item.label)}</strong>
                <small className="block truncate text-xs text-foreground-muted">{text(item.app, item.group)}</small>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
  const panel = (onNavigate?: () => void) => (
    <ModulePanel app={app} closedGroups={closedGroups} onToggleGroup={toggleGroup} text={text} onNavigate={onNavigate} />
  );

  // Until the site opens, every screen but getting started points at it.
  const startBanner = launched === false && pathname !== "/cp/start" && (
    <Link
      href="/cp/start"
      className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-warning-border bg-warning-soft px-4 py-2 text-sm text-warning no-underline hover:underline"
    >
      <span>{t("cp.start.banner")}</span>
      <span className="shrink-0 font-medium">{t("cp.section.start")} →</span>
    </Link>
  );
  // The workspace's own account menu (src/shell/user-menu.tsx), so the two
  // read the same: the operator's role under the address, their account as
  // its one row.
  const sessionMenu = (pill?: boolean) => (
    <UserMenu
      user={{ name: operator.name, email: operator.email }}
      subtitle={session ? session.subtitle(operator) : t(`cp.role.${operator.role}`)}
      links={[{ href: session?.account ?? "/cp/profile", label: t("cp.section.profile"), icon: <CircleUser aria-hidden /> }]}
      variant={pill ? "pill" : "bar"}
      onLogout={() => void signOut()}
    />
  );

  // Settings, in either design: one row in the menu, and its screens as tabs
  // over the work area — as the workspace's dashboard has its own. The store's
  // group is not among them; it has its own place (the rail, or its own row).
  const settings = rail.find((entry) => entry.id === SETTINGS_APP);
  const storeItem = settings?.sections.find((section) => section.id === STORE_GROUP)?.items[0];
  const storeOn = !!storeItem && pathname === storeItem.href;
  const settingsItems = (settings?.sections ?? []).filter((section) => section.id !== STORE_GROUP).flatMap((section) => section.items);
  const isOn = (item: ConsoleDestination) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
  const settingsOpen = app.id === SETTINGS_APP && !storeOn;
  // A count on a menu row, as the design has them: red for what is alerting,
  // the accent for how far getting started has come.
  const badgeFor = (href: string): React.ReactNode => {
    const pill =
      "ms-auto inline-grid h-[18px] min-w-[18px] shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-bold tabular-nums";
    if (href === ALERTS && alerting > 0)
      return (
        <span aria-label={String(alerting)} className={cn(pill, "bg-danger-solid text-on-accent")}>
          {alerting}
        </span>
      );
    if (href === START && startSteps && startSteps.total > 0)
      return (
        <span className={cn(pill, "bg-accent-soft text-accent-subtle-foreground")}>
          {startSteps.done}/{startSteps.total}
        </span>
      );
    return null;
  };
  const settingsTabs = settingsOpen && settings && (
    <div className="-mx-1 mb-6 max-w-full min-w-0 overflow-x-auto px-1 py-0.5">
      <nav aria-label={text(settings, settings.label)} className="flex w-max gap-1 rounded-full border border-line bg-surface p-1">
        {settingsItems.map((item) => {
          const on = isOn(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "flex h-9 items-center gap-2 rounded-full px-4 text-sm whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
                on
                  ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                  : "font-semibold text-muted hover:bg-background-muted hover:text-foreground",
              )}
            >
              {item.icon}
              {text(settings, item.label)}
            </Link>
          );
        })}
      </nav>
    </div>
  );

  // The 2026-10 design (src/shell/theme `dashboard: "v2"`, the main site's «багангүй»
  // one): no rail — every app's screens in one sidebar, each app a heading
  // over its destinations; the bar carries the trail, the search and the
  // operator. Same apps, same links as the rail + panel below.
  if (design === "v2") {
    const here = rail
      .flatMap((entry) => entry.sections.flatMap((section) => section.items.map((item) => ({ item, entry }))))
      .filter(({ item }) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/")))
      .sort((a, b) => b.item.href.length - a.item.href.length)[0];
    const ordered = rail.filter((entry) => entry.id !== SETTINGS_APP);
    const row = (on: boolean) =>
      cn(
        "flex h-[38px] items-center gap-2.5 rounded-[10px] px-2.5 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[17px] [&_svg]:shrink-0",
        on
          ? "bg-accent-soft font-semibold text-accent-subtle-foreground"
          : "text-foreground-muted hover:bg-background-muted hover:text-foreground [&_svg]:text-subtle",
      );
    const sidebar = (onNavigate?: () => void) => (
      <div className="flex min-h-full flex-col gap-0.5 px-3 pb-3.5">
        <div className="-mx-3 mb-2 flex h-[72px] shrink-0 items-center gap-2.5 border-b border-line px-4">
          <Link
            href={home}
            className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src={brand.logoUrl} width={34} height={34} alt="" className="size-[34px] shrink-0 rounded-[10px]" />
            <span className="min-w-0">
              <b className="block truncate text-sm text-foreground">{brand.name}</b>
              <small className="block truncate text-xs text-subtle">{t("cp.view.title")}</small>
            </span>
          </Link>
        </div>
        <nav aria-label={t("cp.field.apps")} className="flex flex-col gap-0.5">
          {ordered.map((entry) => (
            <React.Fragment key={entry.id}>
              <h3 className="px-2.5 pt-3.5 pb-1.5 text-[11px] font-bold tracking-[0.07em] text-foreground-subtle uppercase">
                {text(entry, entry.label)}
              </h3>
              {entry.sections
                .flatMap((section) => section.items)
                .map((item) => {
                  const on = here?.item.href === item.href;
                  return (
                    <Link key={item.href} href={item.href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={row(on)}>
                      {item.icon}
                      <span className="min-w-0 flex-1 truncate">{text(entry, item.label)}</span>
                      {badgeFor(item.href)}
                    </Link>
                  );
                })}
            </React.Fragment>
          ))}
          {settings && (
            <>
              <span aria-hidden className="mx-2.5 my-2.5 border-t border-line" />
              {storeItem && (
                <Link href={storeItem.href} onClick={onNavigate} aria-current={storeOn ? "page" : undefined} className={row(storeOn)}>
                  {storeItem.icon}
                  <span className="min-w-0 flex-1 truncate">{text(settings, storeItem.label)}</span>
                </Link>
              )}
              {settingsItems.length > 0 && (
                <Link
                  href={settingsItems[0].href}
                  onClick={onNavigate}
                  aria-current={settingsOpen ? "page" : undefined}
                  className={row(settingsOpen)}
                >
                  {settings.icon}
                  <span className="min-w-0 flex-1 truncate">{text(settings, settings.label)}</span>
                </Link>
              )}
            </>
          )}
        </nav>
        <ConsoleFooter className="mt-auto border-t border-line px-1.5 pt-3" />
      </div>
    );
    return (
      <ConsoleContext.Provider value={consoleValue}>
        <div className="flex h-dvh overflow-hidden bg-background text-foreground">
          <aside
            aria-label={t("cp.field.apps")}
            className="hidden w-[260px] shrink-0 overflow-y-auto border-r border-line bg-card lg:block"
          >
            {sidebar()}
          </aside>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-line bg-card px-7 max-lg:px-4">
              <IconButton
                ref={drawerTrigger}
                aria-label={t("web.action.toggle_menu")}
                aria-expanded={mobileOpen}
                icon={<HamburgerIcon />}
                variant="ghost"
                size="sm"
                className="lg:hidden"
                onClick={() => setMobileOpen(true)}
              />
              <nav
                aria-label={t("web.label.breadcrumb")}
                className="flex min-w-0 flex-1 items-center gap-1.5 text-sm font-semibold whitespace-nowrap text-subtle"
              >
                <span className="truncate max-sm:hidden">{here ? text(here.entry, here.entry.label) : t("cp.view.title")}</span>
                {here && (
                  <>
                    <span aria-hidden className="max-sm:hidden">
                      /
                    </span>
                    <b className="truncate text-foreground" aria-current="page">
                      {text(here.entry, here.item.label)}
                    </b>
                  </>
                )}
              </nav>
              <div className="ms-auto hidden w-full max-w-[380px] md:block">{searchBox}</div>
              {sessionMenu(true)}
            </header>
            <main data-work-area className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-8 pt-7 pb-12 max-lg:px-4 max-lg:pt-5">
              {settingsTabs}
              {startBanner}
              {children}
            </main>
          </div>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent
              side="left"
              showClose={false}
              aria-describedby={undefined}
              returnFocusTo={drawerTrigger}
              className="w-[280px] overflow-y-auto bg-card p-0"
            >
              <SheetTitle className="sr-only">{t("cp.view.title")}</SheetTitle>
              {sidebar(() => setMobileOpen(false))}
            </SheetContent>
          </Sheet>
        </div>
      </ConsoleContext.Provider>
    );
  }

  // The classic design, as the workspace draws it (src/shell/layout.tsx):
  // the rail holds the apps the store installed and the store itself; the
  // core's apps are not among them but the console's ground — their groups,
  // one after another, are the panel whenever no installed app is open, with
  // Settings folded in as its last row, opening in place.
  if (!single) {
    const core = rail.filter((entry) => entry.id.startsWith(CORE_PREFIX) && entry.id !== SETTINGS_APP);
    const atHome = app.id.startsWith(CORE_PREFIX);
    const installed = rail.filter((entry) => !entry.id.startsWith(CORE_PREFIX));
    const appTiles: Tile[] = installed.map((entry) => ({
      id: entry.id,
      href: entry.sections[0]?.items[0]?.href ?? home,
      external: false,
      active: !storeOn && entry.id === app.id,
      label: text(entry, entry.label),
      icon: entry.icon,
    }));
    const storeTile: Tile | undefined = storeItem && {
      id: "store",
      href: storeItem.href,
      external: false,
      active: storeOn,
      label: t("web.label.store_short"),
      icon: <MenuIcon name="store" />,
    };
    const homeTile: Tile = {
      id: "home",
      href: home,
      external: false,
      active: atHome && !storeOn,
      label: t("web.label.home"),
      icon: <House />,
    };
    const groups = (entry: ConsoleApp, onNavigate?: () => void) =>
      entry.sections.map((section) => (
        <MenuGroup
          key={section.id}
          id={section.id}
          title={text(entry, section.label ?? section.id)}
          closed={closedGroups.includes(section.id)}
          onToggle={toggleGroup}
        >
          {section.items.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              active={isOn(item)}
              icon={item.icon}
              label={text(entry, item.label)}
              onNavigate={onNavigate}
              badge={badgeFor(item.href)}
            />
          ))}
        </MenuGroup>
      ));
    // At home the panel is the v2 sidebar's, grouped the same way: a group
    // per core app over all its screens, then the store and Settings.
    const panel = (onNavigate?: () => void) =>
      atHome ? (
        <>
          {core.map((entry) => (
            <MenuGroup
              key={entry.id}
              id={entry.id}
              title={text(entry, entry.label)}
              closed={closedGroups.includes(entry.id)}
              onToggle={toggleGroup}
            >
              {entry.sections
                .flatMap((section) => section.items)
                .map((item) => (
                  <NavLink
                    key={item.href}
                    href={item.href}
                    active={isOn(item)}
                    icon={item.icon}
                    label={text(entry, item.label)}
                    onNavigate={onNavigate}
                    badge={badgeFor(item.href)}
                  />
                ))}
            </MenuGroup>
          ))}
          {settings && (
            <ul className="mt-3 flex flex-col gap-px border-t border-line pt-3">
              {storeItem && (
                <NavLink
                  href={storeItem.href}
                  active={storeOn}
                  icon={storeItem.icon}
                  label={text(settings, storeItem.label)}
                  onNavigate={onNavigate}
                />
              )}
              {settingsItems.length > 0 && (
                <NavLink
                  href={settingsItems[0].href}
                  active={settingsOpen}
                  icon={settings.icon}
                  label={text(settings, settings.label)}
                  onNavigate={onNavigate}
                />
              )}
            </ul>
          )}
        </>
      ) : (
        groups(app, onNavigate)
      );
    const here = [...app.sections.flatMap((section) => section.items)].filter(isOn).sort((a, b) => b.href.length - a.href.length)[0];
    const crumbs = [atHome && !settingsOpen ? undefined : appLabel, here && text(app, here.label)].filter(
      (crumb): crumb is string => !!crumb,
    );
    // The panel's card: the console and who is in it, where the workspace
    // names the organisation and the member's role.
    const card = (
      <Link
        href={home}
        className="flex w-full min-w-0 items-center gap-2.5 rounded-[14px] border border-accent/25 bg-accent-soft p-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {/* Initials, as the workspace's card has them: the mark is already on the rail above. */}
        <span aria-hidden className="initials grid size-9 shrink-0 place-items-center border-accent/25! bg-surface! text-[13px]">
          {initialsOf(brand.name)}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="truncate text-sm leading-[1.2] text-foreground">{t("cp.view.title")}</b>
          <span className="flex min-w-0">
            <span className="truncate rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
              {session ? session.subtitle(operator) : t(`cp.role.${operator.role}`)}
            </span>
          </span>
        </span>
      </Link>
    );
    return (
      <ConsoleContext.Provider value={consoleValue}>
        <div className="flex h-dvh overflow-hidden bg-background text-foreground">
          <ShellRail
            tiles={appTiles}
            label={t("cp.field.apps")}
            store={storeTile}
            brand={
              <Link
                href={home}
                aria-label={brand.name}
                title={brand.name}
                className="grid size-11 place-items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-[12px]" />
              </Link>
            }
          />
          <Sidebar
            aria-label={appLabel}
            header={card}
            footer={<ConsoleFooter name={brand.name} className="h-9 px-2" />}
            className={cn(
              "h-auto bg-background md:hidden [&>button:last-child]:hidden [&>div:first-child]:h-[68px] [&>div:first-child]:border-line [&>div:first-child]:px-3",
              panelOpen && "lg:flex",
            )}
          >
            {!atHome && (
              <div className="flex items-center gap-2 px-2 pb-1">
                <span className="shrink-0 text-accent [&_svg]:size-5">{app.icon}</span>
                <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{appLabel}</h2>
              </div>
            )}
            {panel()}
          </Sidebar>
          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <TopNav
              className="h-[68px] shrink-0 gap-5 border-line bg-card px-6 max-sm:px-4"
              logo={
                <div className="flex min-w-0 items-center gap-2">
                  <IconButton
                    ref={drawerTrigger}
                    aria-label={t("web.action.toggle_menu")}
                    aria-expanded={mobileOpen}
                    icon={<HamburgerIcon />}
                    className={cn(BOXED, "lg:hidden")}
                    onClick={togglePanel}
                  />
                  <IconButton
                    aria-label={t("web.action.toggle_menu")}
                    aria-expanded={panelOpen}
                    icon={<PanelLeft />}
                    className={cn(BOXED, "hidden lg:inline-flex", !panelOpen && "bg-accent-soft text-accent")}
                    onClick={togglePanel}
                  />
                  <nav aria-label={t("web.label.breadcrumb")} className="ms-1 hidden min-w-0 items-center gap-2 text-sm sm:flex">
                    <span className="shrink-0 font-semibold text-subtle max-md:hidden">{t("cp.view.title")}</span>
                    {crumbs.map((crumb, i) => (
                      <React.Fragment key={crumb}>
                        <ChevronRight className="size-3.5 shrink-0 text-foreground-subtle max-md:hidden" aria-hidden />
                        {i === crumbs.length - 1 ? (
                          <strong className="truncate text-foreground" aria-current="page">
                            {crumb}
                          </strong>
                        ) : (
                          <span className="shrink-0 font-semibold text-subtle max-md:hidden">{crumb}</span>
                        )}
                      </React.Fragment>
                    ))}
                  </nav>
                </div>
              }
              actions={
                <>
                  <div className="w-64">{searchBox}</div>
                  <span aria-hidden className="mx-1.5 hidden h-7 w-px bg-line sm:block" />
                  {sessionMenu()}
                </>
              }
            />
            <main data-work-area className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
              {settingsTabs}
              {startBanner}
              {children}
            </main>
          </div>
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetContent side="left" showClose={false} aria-describedby={undefined} returnFocusTo={drawerTrigger} className="w-72 p-0">
              <SheetTitle className="sr-only">{t("cp.view.title")}</SheetTitle>
              <Sidebar
                aria-label={appLabel}
                header={<ModuleStrip tiles={[homeTile, ...appTiles, ...(storeTile ? [storeTile] : [])]} label={t("cp.field.apps")} />}
                className="flex h-full w-full border-r-0 [&>button:last-child]:hidden"
              >
                <div className="border-b border-border px-1 pb-3">{card}</div>
                {panel(() => setMobileOpen(false))}
              </Sidebar>
            </SheetContent>
          </Sheet>
        </div>
      </ConsoleContext.Provider>
    );
  }

  return (
    <ConsoleContext.Provider value={consoleValue}>
      {/* One screen tall, only <main> scrolls; min-h-0 down the column so the
          flex children can shrink below their content. */}
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
        {/* The desktop panel (≥lg). The library's rail is `hidden md:flex`;
            the console promotes the breakpoint to lg and serves a drawer
            below it. With a rail beside it the panel is fixed-width and its
            own collapse control is hidden — the rail is the icon tier; on
            its own it folds to icons the library's way. */}
        <Sidebar
          aria-label={appLabel}
          collapsed={!panelOpen}
          onCollapsedChange={(next) => setPanel(!next)}
          header={<BrandLink home={home} withName />}
          footer={<ConsoleFooter />}
          className="bg-background md:hidden lg:flex"
        >
          {panel()}
        </Sidebar>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <TopNav
            className="bg-card"
            logo={
              <div className="flex min-w-0 items-center gap-2">
                <IconButton
                  ref={drawerTrigger}
                  aria-label={t("web.action.toggle_menu")}
                  aria-expanded={mobileOpen}
                  icon={<HamburgerIcon />}
                  variant="ghost"
                  size="sm"
                  onClick={togglePanel}
                />
                {/* The module is named at the top of the panel from lg; below
                    that the panel is off screen, so the bar names it. */}
                <span className="ml-1 shrink-0 text-accent lg:hidden [&_svg]:size-5">{app.icon}</span>
                <span className="min-w-0 lg:hidden">
                  <small className="block truncate text-xs leading-4 text-foreground-muted">{brand.name}</small>
                  <strong className="block truncate text-sm leading-5 text-foreground">{appLabel}</strong>
                </span>
                {/* Where the workspace names the organisation, the console
                    names the operator: "whose session is this". */}
                <span className="ml-4 hidden min-w-0 items-center gap-2 lg:flex">
                  <span aria-hidden className="size-2 shrink-0 rounded-full bg-success" />
                  <strong className="max-w-56 truncate text-sm font-semibold text-foreground">{operator.name}</strong>
                </span>
              </div>
            }
            search={searchBox}
            actions={sessionMenu()}
          />
          {/* No centring wrapper: the main fills its column, and a max-w here
              left a wide screen with a band of empty chrome down each side of
              a page whose tables want the width. `relative`, so an sr-only
              label deep in a long page resolves against this pane and not
              the document. */}
          <main data-work-area className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            {startBanner}
            {children}
          </main>
        </div>

        {/* Below lg the same panel slides in as a drawer. Escape, the
            backdrop and the focus trap are the Sheet's; a destination chosen
            inside it closes it, a tile only switches the panel. */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            showClose={false}
            aria-describedby={undefined}
            className="w-72 p-0"
            onCloseAutoFocus={(event) => {
              if (!drawerTrigger.current) return;
              event.preventDefault();
              drawerTrigger.current.focus();
            }}
          >
            <SheetTitle className="sr-only">{t("cp.view.title")}</SheetTitle>
            <Sidebar
              aria-label={appLabel}
              header={<BrandLink home={home} withName />}
              className="flex h-full w-full border-r-0 [&>button:last-child]:hidden"
            >
              {panel(() => setMobileOpen(false))}
            </Sidebar>
          </SheetContent>
        </Sheet>
      </div>
    </ConsoleContext.Provider>
  );
}

/**
 * The panel's foot: which server this is and the core it runs, with a dot for
 * whether it answers. The core's version, not a distribution's: the console
 * is where the core is updated (/cp/ops/updates).
 */
function ConsoleFooter({ className, name }: { className?: string; name?: string }) {
  const [health, setHealth] = useState<{ version?: string; ok: boolean } | null>(null);
  useEffect(() => {
    void api.platformHealth().then((h) => {
      if (h) setHealth({ version: h.platform_version || h.version, ok: h.status === "ok" });
    });
  }, []);
  return (
    <div className={cn("flex min-w-0 items-center gap-2 text-xs text-subtle", className)}>
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", health && !health.ok ? "bg-warning-solid" : "bg-success-solid")} />
      {/* Classic: the product and its version, as the workspace's foot; v2: the host. */}
      <span className={cn("truncate", name && "font-mono text-[11px] font-semibold")}>
        {name ?? window.location.host}
        {health?.version ? `${name ? " " : " · "}v${health.version}` : ""}
      </span>
    </div>
  );
}

/**
 * The brand mark, and the way home. The mark the product uses, for the same
 * reason the product uses it: a second mark in the corner was a second brand
 * nobody chose.
 */
function BrandLink({ home, withName }: { home: string; withName?: boolean }) {
  const { t } = useI18n();
  const brand = useBrand();
  const { collapsed } = useSidebar();
  return (
    <Link
      href={home}
      aria-label={t("cp.view.title")}
      className="flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
    >
      <img src={brand.logoUrl} width={32} height={32} alt="" className="size-8 shrink-0 rounded-md" />
      {withName && !collapsed && <span className="truncate text-sm font-semibold text-foreground">{brand.name}</span>}
    </Link>
  );
}

/**
 * Division two: the current app's groups of destinations, each a folding
 * SidebarGroup whose open state is the operator's — remembered by the
 * group's id, which is a translation key and so survives a change of
 * language. A sidebar folded to icons has no room for a heading, so there
 * the library draws every group open and unlabelled.
 */
function ModulePanel({
  app,
  closedGroups,
  onToggleGroup,
  text,
  onNavigate,
}: {
  app: ConsoleApp;
  closedGroups: string[];
  onToggleGroup: (id: string) => void;
  text: Text;
  onNavigate?: () => void;
}) {
  return (
    <>
      {app.sections.map((section) => (
        <SidebarSection key={section.id}>
          <SidebarGroup
            label={text(app, section.label ?? section.id)}
            open={!closedGroups.includes(section.id)}
            onOpenChange={() => onToggleGroup(section.id)}
          >
            {section.items.map((item) => (
              <ConsoleLink
                key={item.href}
                href={item.href}
                exact={item.exact}
                icon={item.icon}
                label={text(app, item.label)}
                onNavigate={onNavigate}
              />
            ))}
          </SidebarGroup>
        </SidebarSection>
      ))}
    </>
  );
}

/**
 * One destination.
 *
 * `exact` exists for the front page: every other route begins with /cp, so a
 * prefix test would light the first entry on every screen in the console.
 * The library item wraps the router's Link so a click stays a client-side
 * navigation — the frame is a layout and must survive it.
 */
function ConsoleLink({
  href,
  label,
  icon,
  exact,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: React.ReactNode;
  exact?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(href + "/");
  // The icon goes through the item's prop: with asChild the Link's own
  // children become the label, wrapped in an inline truncating span, so an
  // icon passed as a child breaks onto its own line.
  return (
    <SidebarItem asChild active={active} tooltip={label} icon={icon}>
      <Link
        href={href}
        onClick={onNavigate}
        className={cn(
          // Active = accent bar + weight + background, never colour alone.
          "relative before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-accent before:opacity-0",
          active && "bg-accent-soft text-on-accent-soft before:opacity-100",
        )}
      >
        {label}
      </Link>
    </SidebarItem>
  );
}

/**
 * The operator's way in: password, TOTP and — where the server has it — eID,
 * drawn inside a door. The console's door is ConsoleLanding; the monitoring
 * app (src/features/monitor) hands its own and signs in to the same operator
 * session, without eID (its same-device return is the console's route).
 */
export function ConsoleSignIn({
  onSignedIn,
  Landing = ConsoleLanding,
  withEID = true,
}: {
  onSignedIn: (operator: Operator) => void;
  Landing?: React.ComponentType<{ eid: React.ReactNode; form: React.ReactNode }>;
  withEID?: boolean;
}) {
  const { t, locale } = useI18n();
  const pathname = usePathname();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  // Offered only where the server has eID: off until asked, and a failed ask
  // leaves the door out rather than drawing one that answers 404.
  const [eidEnabled, setEIDEnabled] = useState(false);
  useEffect(() => {
    if (!withEID) return;
    cp.eidAvailable()
      .then((a) => setEIDEnabled(a.enabled))
      .catch(() => setEIDEnabled(false));
  }, [withEID]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFailure("");
    try {
      const result = await cp.signIn(email, password, code);
      onSignedIn(result.operator);
    } catch (error) {
      // A refusal says one thing. Which of the three was wrong is
      // deliberately not said — the API does not distinguish them either.
      // What the platform can explain better (a rate limit, a server that is
      // down) is said in the reader's language instead.
      setFailure(describeError(error, t, t("cp.login.failed")));
      setCode("");
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {failure && (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      )}
      <Input
        type="email"
        label={t("cp.field.email")}
        prefix={<Mail aria-hidden="true" />}
        placeholder="operator@gerege.mn"
        autoComplete="username"
        required
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <Input
        type="password"
        label={t("cp.field.password")}
        prefix={<Lock aria-hidden="true" />}
        autoComplete="current-password"
        required
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <CodeBoxes
        label={t("cp.field.code")}
        meta={locale === "mn" ? "6 орон" : "6 digits"}
        digitLabel={(n) => (locale === "mn" ? `${n}-р орон` : `Digit ${n}`)}
        hint={locale === "mn" ? "Authenticator апп дээрх одоогийн код" : "The current code in your authenticator app"}
        value={code}
        onChange={setCode}
      />
      <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
        {t("cp.action.sign_in")}
      </Button>
    </form>
  );

  // The front door is src/features/console/console-landing.tsx; this keeps the way in.
  // eID is the same widget as the public sign-in (public/eid-login.js),
  // pointed at the console's own routes and drawn inline in the card's eID
  // tab: the QR is there as soon as the tab is. QR only — an operator has no
  // registration-number door. The password with its authenticator code is the
  // card's other tab, and the whole card where the server has no eID.
  return (
    <Landing
      eid={
        eidEnabled ? (
          <EIDWidget
            api={consoleAPI()}
            // Drawn in the card's eID tab itself, the QR at once: no button, no dialog.
            options={{
              startPath: "/session/eid/start",
              pollPath: "/session/eid",
              qrPath: "/session/eid/qr",
              mePath: "/me",
              registration: false,
              inline: true,
            }}
            kind="cp-signin"
            next={pathname}
            onSuccess={(result) => {
              if (result.operator) onSignedIn(result.operator as Operator);
              else window.location.reload();
            }}
          />
        ) : null
      }
      form={form}
    />
  );
}
