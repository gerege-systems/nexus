"use client";

/**
 * The console's frame: who is signed in, and the sign-in form when nobody is.
 *
 * Every /cp page renders inside it, so there is one place that decides whether
 * the operator is signed in and one place that draws the form. A page that made
 * that decision for itself would eventually make it differently.
 *
 * Signed in, the operator console (/cp) is drawn in three places
 * (./places/place-frame: «Анхаарах», «Байгууллага, хүн», «Тохиргоо», esign's
 * console design), its menu read from the core (GET /apps/menus) and assigned to
 * the places by address. A console app on a host of its own (./app-frame: the
 * DWH, the backups) brings its one app and its session, and gets the library's
 * collapsible sidebar around it.
 */

import React, { Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, CircleUser, Menu as HamburgerIcon, PanelLeft, Search } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Sidebar, SidebarGroup, SidebarItem, SidebarSection, useSidebar } from "@/components/ui/sidebar";
import { Spinner } from "@/components/ui/spinner";
import { TopNav } from "@/components/ui/top-nav";
import { cn } from "@/lib/utils";
import { workPanel } from "@/shared/frame-panels";

import { cp, Unauthorized, type ConsoleTile, type Operator } from "@/portals/admin/console/api";
import { AccountMenu as UserMenu } from "@/shell/account-menu";
import { useI18n } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { FALLBACK, SETTINGS_APP } from "@/portals/admin/console/settings-nav";
import { ConsoleSignIn } from "@/portals/admin/console/console-sign-in";
import { ConsolePhone } from "@/portals/admin/console/console-phone";
import { PlaceFrame } from "@/portals/admin/console/places/place-frame";
import { usePhone } from "@/shared/hooks/use-phone";
import { GroupModeSwitch } from "@/shell/group-mode-switch";
import type { GroupMode } from "@/shell/group-mode";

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
 * stranger to the platform's e-ID login. Nothing else about the frame differs.
 */
export interface ConsoleSession {
  me: () => Promise<Operator | null>;
  signOut: () => Promise<void>;
  subtitle: (who: Operator) => string;
  SignIn: React.ComponentType<{ onSignedIn: (who: Operator) => void }>;
  /** Where the account menu's "My account" goes; absent, the console's own /cp/profile. */
  account?: string;
  /** Where the bell goes (the developer site's /dev/inbox); absent, the console's own /cp/inbox. */
  inbox?: string;
}

// Settings' id (backend/internal/console/apps/builtin.go), for the phone's frame of a console app.
export { SETTINGS_APP };

// Which app the operator is in.
//
// The longest matching destination wins, as the workspace's rail decides it:
// "/cp/ops" and "/cp" both prefix-match a route under ops, and a plain
// startsWith would light the console tile on every screen in the deployment.
// A console host's "/" is its home route, served there by proxy.ts.
const atHome = (pathname: string, home = "/cp") => (pathname === "/" ? home : pathname);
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
  home: string;
  signOut: () => Promise<void>;
  /** Reads the menu again: the store calls it after installing or switching an app. */
  reloadApps: () => Promise<void>;
  /** Reads the signed-in operator again: My account calls it after a rename. */
  reloadOperator: () => Promise<void>;
}

const ConsoleContext = createContext<ConsoleState | null>(null);

// The placeholder for the instant before there is anything else to show: the
// session is still resolving, or there is no app to draw a shell around yet.
function Loading() {
  const { t } = useI18n();
  return (
    <div className="grid min-h-dvh place-items-center bg-background">
      <Spinner size="lg" tone="neutral" label={t("base.message.loading")} />
    </div>
  );
}

/**
 * useReloadConsoleApps reads the menu from the server again. Outside the frame (a
 * screen rendered on its own in a test) there is no menu and it does nothing.
 */
export function useReloadConsoleApps(): () => Promise<void> {
  return useContext(ConsoleContext)?.reloadApps ?? noReload;
}
const noReload = async () => {};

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
  const pathname = atHome(usePathname(), home);
  const phone = usePhone();
  // The operator console's menu as the core served it (GET /apps/menus); a console app brings its own `apps`.
  const [tiles, setTiles] = useState<ConsoleTile[]>([]);
  const rail = apps ?? [];
  const maybeApp = rail.length ? appFor(pathname, rail) : undefined;
  const [operator, setOperator] = useState<Operator | null>(null);
  const [loading, setLoading] = useState(true);
  // A fresh deployment: no operator to sign in as yet, so the door is the
  // first-run wizard instead of the form.
  const [setupRequired, setSetupRequired] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [closedGroups, setClosedGroups] = useState<string[]>([]);
  // How the menu's groups open, as an organisation's panel has it (shell/group-mode-switch): all, none, or one at a time.
  const [groupMode, setGroupModeState] = useState<GroupMode>("open");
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
      const mode = localStorage.getItem(GROUPS_KEY + "_mode");
      if (mode === "open" || mode === "closed" || mode === "accordion") setGroupModeState(mode);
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
  // `visible`: the menu's groups on screen, what «all» and «one at a time» act on.
  function toggleGroup(id: string, visible: string[]) {
    // One at a time: opening a group folds the others.
    if (groupMode === "accordion" && closedGroups.includes(id)) return persistGroups(visible.filter((x) => x !== id));
    persistGroups(closedGroups.includes(id) ? closedGroups.filter((x) => x !== id) : [...closedGroups, id]);
  }
  function setGroupMode(mode: GroupMode, visible: string[]) {
    setGroupModeState(mode);
    localStorage.setItem(GROUPS_KEY + "_mode", mode);
    // All open, all folded, or only the first open.
    persistGroups(mode === "open" ? [] : mode === "closed" ? visible : visible.slice(1));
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
        if (!apps) setTiles(menus?.apps ?? FALLBACK);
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

  const reloadApps = useCallback(async () => {
    if (apps || session) return;
    const menus = await cp.consoleAppMenus().catch(() => null);
    if (menus) setTiles(menus.apps);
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
    () => ({ operator: operator as Operator, home, signOut, reloadApps, reloadOperator: load }),
    [operator, home, signOut, reloadApps, load],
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

  // The operator console: three places (./places/place-frame).
  if (!apps && !session)
    return (
      <ConsoleContext.Provider value={consoleValue}>
        <Suspense fallback={<Loading />}>
          <PlaceFrame operator={operator} tiles={tiles} onSignOut={() => void signOut()}>
            {children}
          </PlaceFrame>
        </Suspense>
      </ConsoleContext.Provider>
    );

  // A console app whose menu came back empty gets the placeholder, not a crash.
  if (!maybeApp) return <Loading />;
  const app = maybeApp;
  const appLabel = text(app, app.label);
  // The search over every destination, in the bar.
  const searchBox = (
    <div className="relative">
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
    <ModulePanel
      app={app}
      closedGroups={closedGroups}
      onToggleGroup={(id) =>
        toggleGroup(
          id,
          app.sections.map((section) => section.id),
        )
      }
      text={text}
      onNavigate={onNavigate}
    />
  );

  // The workspace's own account menu (src/shell/account-menu.tsx, without the workspace's API), so the two
  // read the same: the operator's role under the address, their account as its one row.
  const sessionMenu = () => (
    <>
      {session?.inbox && (
        <Link
          href={session.inbox}
          aria-label={t("cp.section.inbox")}
          className="grid size-9 shrink-0 place-items-center rounded-full text-foreground-muted hover:bg-background-muted hover:text-foreground"
        >
          <Bell className="size-5" aria-hidden />
        </Link>
      )}
      <UserMenu
        user={{ name: operator.name, email: operator.email }}
        subtitle={session ? session.subtitle(operator) : t(`cp.role.${operator.role}`)}
        links={[{ href: session?.account ?? "/cp?me=1", label: t("cp.section.profile"), icon: <CircleUser aria-hidden /> }]}
        onLogout={() => void signOut()}
      />
    </>
  );

  if (phone)
    return (
      <ConsoleContext.Provider value={consoleValue}>
        <Suspense fallback={null}>
          <ConsolePhone
            rail={rail}
            text={text}
            settingsId={SETTINGS_APP}
            operator={operator}
            role={session ? session.subtitle(operator) : t(`cp.role.${operator.role}`)}
            onLogout={() => void signOut()}
            inbox={session?.inbox}
          >
            {children}
          </ConsolePhone>
        </Suspense>
      </ConsoleContext.Provider>
    );

  // The panel's foot, as an organisation's: how the groups open, and the panel's fold.
  const visibleGroups = app.sections.map((section) => section.id);
  const menuFoot = (
    <GroupModeSwitch
      mode={groupMode}
      onChange={(mode) => setGroupMode(mode, visibleGroups)}
      extra={
        <IconButton
          aria-label={t("web.action.fold_panel")}
          aria-expanded={panelOpen}
          icon={<PanelLeft />}
          className="size-full rounded-[8px] text-subtle hover:bg-background-muted hover:text-foreground [&_svg]:size-4"
          onClick={togglePanel}
        />
      }
    />
  );

  return (
    <ConsoleContext.Provider value={consoleValue}>
      {/* One screen tall, only <main> scrolls; min-h-0 down the column so the
          flex children can shrink below their content. */}
      <div className="flex h-dvh overflow-hidden bg-background text-foreground">
        {/* The desktop panel (≥lg). The library's rail is `hidden md:flex`;
            the console promotes the breakpoint to lg and serves a drawer
            below it. Its own collapse control is hidden here as everywhere: the
            bar's menu button already opens and closes the panel. */}
        <Sidebar
          aria-label={appLabel}
          collapsed={!panelOpen}
          onCollapsedChange={(next) => setPanel(!next)}
          header={<BrandLink home={home} withName />}
          footer={menuFoot}
          className="bg-background md:hidden lg:flex [&>button:last-child]:hidden"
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
          <main data-work-area className={cn(workPanel, "lg:me-5")}>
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
  const pathname = atHome(usePathname(), useContext(ConsoleContext)?.home);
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
