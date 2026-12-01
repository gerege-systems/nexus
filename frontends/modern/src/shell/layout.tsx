"use client";

import React, { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { IconButton } from "@/components/ui/icon-button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Sidebar, SidebarItem } from "@/components/ui/sidebar";
import { TopNav } from "@/components/ui/top-nav";
import { cn } from "@/lib/utils";
import { api, APP_MENU_CHANGED_EVENT } from "@/shell/api";
import { loadMe, resetAccess, type Identity } from "@/shell/access";
import { isUnauthorized } from "@/shared/api/error";
import { httpUrl } from "@/shared/external-url";
import { useI18n } from "@/shared/i18n";
import { RouteSubTabs } from "@/shell/route-sub-tabs";
import { useBrand } from "@/shared/brand-context";
import { BrandMark, PanelFoot } from "@/shell/brand-foot";
import UserMenu, { initialsOf, orgQuickLinks } from "@/shell/user-menu";
import NotificationBell from "@/shell/notification-bell";
import { signOut } from "@/shell/sign-out";
import { invokeShell, useShell, SHELL_EVENTS, SHELL_METHODS, type ShellNavigatePayload, type ShellSearchPayload } from "@/shell/shell";
import { currentDeviceLine, type DeviceLine } from "@/shell/device-line";
import { isEmbedHost } from "@/shared/miniapp-guest";
import { MenuIcon } from "@/shell/icons";
import { BOARD_SIDE, MENU_FILTERS, MenuHead, ScreenName, SideEmpty } from "@/shared/board-side";
import { orgSectionScreens, sectionNote } from "@/shell/org-sections";
import { TenantSwitcher } from "@/shell/tenant-switcher";
import { WorkspacePhone } from "@/shell/workspace-phone";
import { usePhone } from "@/shared/hooks/use-phone";
import { CountBadge, useBadgeCounts } from "@/shell/menu-badge";
import { AppRail, BOXED, ExternalAnchor, MenuGroup, ModuleStrip, NavLink, type Tile } from "@/shell/shell-parts";
import { isPublicPath } from "@/shell/public-routes";
import { isHome, organisationScreensVisible } from "@/shell/workspace-kind.mjs";
import { WorkShell } from "@/shell/work-shell";
import { BoardAccount, BoardShell, ownsPath } from "@/portals/me/board/board-shell";
import { useGroupMode } from "@/shell/group-mode";
import { GroupModeSwitch } from "@/shell/group-mode-switch";
import { WorkAreaMark } from "@/shell/work-area-mark";
import { MenuFits } from "@/shell/menu-fits";
import { AppPanelHead, AppsTree } from "@/shell/apps-tree";
import { MiniPanel } from "@/shell/mini-panel";
import { ImpersonationBanner } from "@/shell/impersonation-banner";
import { PlatformNotices } from "@/shell/platform-notices";
import { ReturnBar } from "@/shell/return-bar";
import { useSessionExpiry } from "@/shell/use-session-expiry";
import { ShellLoading } from "@/shell/shell-loading";
import {
  House,
  LayoutGrid,
  Menu as HamburgerIcon,
  Building2,
  Search,
  Sparkles,
  BotMessageSquare,
  ShieldCheck,
  RefreshCw,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  PanelLeft,
  Plus,
} from "lucide-react";

// app_order and app_chrome describe the app, not the entry: where its tile sits in the rail, and whether it has one at
// all. Both come from the app's manifest — see backend/pkg/catalog.Manifest.
interface MenuItem {
  id: string;
  app_id?: string;
  app_name?: string;
  /** The app's name under its rail tile (manifest short_name); app_name is its tooltip. */
  app_short_name?: string;
  parent_id?: string;
  label: string;
  path?: string;
  external_url?: string;
  icon: string;
  order: number;
  app_order?: number;
  app_chrome?: boolean;
  app_icon?: string;
  /** One of the platform's places (backend MenuDefinition.Place): not the app's own menu. */
  place?: string;
  /** An API path whose {count} the row and the app's tile show (MenuDefinition.Badge; shell/menu-badge). */
  badge?: string;
}
// path is a route in this application; external_url is somewhere else. An app
// installed from the store may be either, so an AppNav carries whichever its
// first menu entry has and the rail renders a Link or an anchor accordingly.
interface AppNav {
  id: string;
  name: string;
  short?: string;
  icon: string;
  path: string;
  externalUrl?: string;
  order: number;
  chrome: boolean;
  menus: MenuItem[];
}

// The two built-ins every workspace has (backend/internal/workspace/menu):
// Platform, whose menu the workspace kind decides — the person's own screens
// in a home, the organisation's in an organisation — and Settings (STORE_APP),
// pinned to the rail's bottom. A route no app claims gets no panel. Platform is
// named here only as the host chrome apps' screens fold into.
const STORE_APP = "nexus.store",
  PLATFORM_APP = "nexus.platform",
  // The places an app's entry may go to.
  PLACES = ["inbox", "outbox", "settings", "services"];
const GROUPS_KEY = "gerege_sidebar_groups",
  RAIL_KEY = "gerege_app_rail";
// Whether a route lives under a menu path. Compared segment by segment, because
// a raw prefix test also matches a sibling whose path merely begins with the
// same characters: "/products-catalog".startsWith("/products") is true, so the
// Products app would claim the other app's routes, highlight its own tile in
// the rail and render its own menu — leaving the sibling unreachable whenever
// both are installed.
function isUnder(pathname: string, path: string) {
  return pathname === path || pathname.startsWith(path.endsWith("/") ? path : path + "/");
}
// Which entry is *the* current one, when several of them match.
//
// isUnder is the right test for "does this app own this route" — an app claims
// its whole subtree — but the wrong one for highlighting a single link, because
// a menu that nests answers yes twice: /organisation/people is under
// /organisation, so Organisation and People both lit up and the sidebar showed
// two current pages. The longest match is the specific one, and the specific
// one is where you are.
function currentPath(pathname: string, paths: string[]) {
  let best = "";
  for (const path of paths) if (path && isUnder(pathname, path) && path.length > best.length) best = path;
  return best;
}

// Where an unordered app sits: after every app that asked for a place, and then
// in id order among its equals. Kept from the list this replaced, which used
// the same 999 for anything it did not name — most apps have no opinion about
// their position and should not have to invent one.
const UNORDERED = 999;

/**
 * The workspace shell, in the design system's "rail + panel" arrangement.
 *
 * A column of app tiles (the rail), beside it the panel of the current app's
 * groups (a library `Sidebar`), above both the `TopNav` with the organisation
 * switcher, the search and the account menu. Below `lg` the rail and panel
 * fold into a `Sheet` drawer behind the hamburger, and the apps become a tab
 * bar along the bottom of the screen. The console (src/portals/admin/console/Console)
 * draws the same arrangement from the same parts.
 */
export default function Layout({ children }: { children: React.ReactNode }) {
  const [menus, setMenus] = useState<MenuItem[]>([]),
    [user, setUser] = useState<Identity | null>(null),
    [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false),
    [panelOpen, setPanelOpen] = useState(true);
  const [query, setQuery] = useState("");
  // The bar's search: a glass tile (as the bell) that opens into the field, ⌘K / Ctrl+K too; empty, it folds back.
  const searchInput = useRef<HTMLInputElement>(null);
  const searchListId = useId();
  const [searchShown, setSearchShown] = useState(false);
  useEffect(() => {
    if (searchShown) searchInput.current?.focus();
  }, [searchShown]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchShown(true);
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  // The hamburger that opens the drawer — focus returns to it on close.
  const drawerTrigger = useRef<HTMLButtonElement>(null);
  // Бүрхүүлийн доторх хайлт: толгой хэсэг зурагдахгүй тул хайлтын талбар нь
  // ажлын мужид түр нээгддэг давхарга болно.
  const [shellSearchOpen, setShellSearchOpen] = useState(false);
  // Бүрхүүл нэвтрэлтийг барьж авсны дараа өгөгдлөө нэг удаа дахин татахад.
  const [authNonce, setAuthNonce] = useState(0);
  // /me эсвэл /menus 401-ээс өөр шалтгаанаар унасан: бүрхүүл хэвээр, дахин
  // оролдох мөр харуулна.
  const [loadFailed, setLoadFailed] = useState(false);
  const reLoginTried = useRef(false);
  const { shell, inShell } = useShell();
  // Төхөөрөмжийн domain шугам. Гүүр байгаа эсэхээс үл хамааран эдгээр host нь
  // зөвхөн native хүрээнд үйлчилдэг тул тэнд web өөрийн chrome-оо зурахгүй.
  // SSR-д `window` байхгүй тул mount-ын дараа уншина.
  const [deviceLine, setDeviceLine] = useState<DeviceLine | null>(null);
  const pathname = usePathname(),
    router = useRouter(),
    { t, locale } = useI18n(),
    brand = useBrand(),
    phone = usePhone();
  const isPublic = isPublicPath(pathname);
  useSessionExpiry(user !== null && !isPublic && !inShell);

  useEffect(() => setPanelOpen(localStorage.getItem("gerege_sidebar_open") !== "false"), []);
  useEffect(() => setDeviceLine(currentDeviceLine()), []);
  const workAreaOnly = inShell || deviceLine !== null;
  // Хэн, ямар цэстэй вэ — нэг удаа. `pathname` энд deps-д байсан тул client
  // талын навигац бүр /me + /menus-ийг дахин татдаг байв: нэг товшилт = хоёр
  // нэмэлт хүсэлт, бүх апп даяар. Цэс өөрчлөгдөхийг APP_MENU_CHANGED_EVENT
  // доор барьж авдаг, хэл солигдоход серверийн орчуулга дахин хэрэгтэй тул
  // `locale` үлдэнэ. /me нь src/shell/access.ts-ийн кэшээр дамжина — хуудас
  // `useAccess()` дуудсан ч хоёр дахь /me явахгүй.
  useEffect(() => {
    if (isPublic) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const [u, m] = await Promise.all([loadMe(), api.getMenus()]);
        if (cancelled) return;
        reLoginTried.current = false;
        setUser(u);
        setMenus(m || []);
        setLoadFailed(false);
      } catch (err) {
        if (cancelled) return;
        // Зөвхөн session байхгүй үед л нэвтрэх дэлгэц рүү. Сүлжээний түр
        // тасалдал, серверийн 500 нь "гарсан" гэсэн үг биш — тэр үед бүрхүүл
        // хэвээр, дахин оролдох товчтой.
        if (!isUnauthorized(err)) {
          setLoadFailed(true);
          return;
        }
        // Бүрхүүл дотор /login гэдэг web хуудас байхгүй — нэвтрэлтийг native тал
        // эзэмшдэг. Тэр барьж авч чадвал өгөгдлөө дахин татна. reLoginTried нь
        // дахин нэвтэрсэн ч session хүчингүй хэвээр байх үед мөчлөг үүсгэхээс
        // сэргийлнэ.
        if (!reLoginTried.current) {
          reLoginTried.current = true;
          const result = await invokeShell(SHELL_METHODS.AUTH_RE_LOGIN);
          if (cancelled) return;
          if (result.ok) {
            resetAccess();
            setAuthNonce((n) => n + 1);
            return;
          }
        }
        // Төхөөрөмжийн шугам дээр `/login` нь шугамын нүүр рүү эргэж
        // шилжүүлэгддэг тул энд түлхвэл мөчлөг үүснэ.
        if (currentDeviceLine()) return;
        // On the embed line there is no sign-in screen either: the host's
        // launch is the credential, and /embed signs in with it again.
        if (isEmbedHost(window.location.host)) {
          router.replace("/embed");
          return;
        }
        // Хаанаас хөөгдсөнөө нэвтрэх дэлгэцэд хэлнэ: нэвтэрсний дараа яг тэр
        // хуудас руу буцна (app/login safeReturnPath-аар шалгадаг).
        const here = window.location.pathname + window.location.search;
        router.push(here === "/" ? "/login" : `/login?next=${encodeURIComponent(here)}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // pathname зориуд орхигдсон, дээрх тайлбарыг үз.
  }, [router, isPublic, locale, authNonce]);
  // Бүрхүүлийн цэс, toolbar, deep link нь ижил гэрээгээр ажлын мужтай ярина.
  useEffect(() => {
    if (!shell) return;
    const offNavigate = shell.on(SHELL_EVENTS.NAVIGATE, (payload) => {
      const path = (payload as ShellNavigatePayload | null)?.path;
      // Зөвхөн апп доторх зам — "//host" нь протокол-харьцангуй гадаад хаяг.
      if (typeof path === "string" && path.startsWith("/") && !path.startsWith("//")) router.push(path);
    });
    const offSearch = shell.on(SHELL_EVENTS.SEARCH, (payload) => {
      const incoming = (payload as ShellSearchPayload | null)?.query;
      if (typeof incoming !== "string") return;
      setQuery(incoming);
      setShellSearchOpen(true);
    });
    return () => {
      offNavigate();
      offSearch();
    };
  }, [shell, router]);
  useEffect(() => {
    if (isPublic) return;
    const refreshMenus = () => {
      void api
        .getMenus()
        .then((m) => setMenus(m || []))
        .catch(() => {});
      // Native цэс нь яг энэ жагсаалтаас баригддаг тул бүрхүүлд ч дуулгана.
      if (shell) void shell.invoke(SHELL_METHODS.MENU_CHANGED, {}).catch(() => {});
    };
    window.addEventListener(APP_MENU_CHANGED_EVENT, refreshMenus);
    return () => window.removeEventListener(APP_MENU_CHANGED_EVENT, refreshMenus);
  }, [isPublic, locale, shell]);
  useEffect(() => {
    setMobileOpen(false);
    setShellSearchOpen(false);
  }, [pathname]);
  // The installed apps' versions, for the work area's corner while one is open: an organisation's from the
  // store (an administrator's; anyone else sees the name).
  const [storeVersions, setStoreVersions] = useState<Record<string, string>>({});
  const appVersions = storeVersions;
  const homeKind = isHome({ kind: user?.workspace_kind });
  // The header's colour tells the two apart: an organisation's a deeper shade of the brand (app/shell-head.css).
  const organisationHere = organisationScreensVisible(user?.workspace_kind);
  useEffect(() => {
    if (organisationHere) document.documentElement.dataset.workspace = "organisation";
    else delete document.documentElement.dataset.workspace;
  }, [organisationHere]);
  // The app rail, or every app in the panel's tree (AppsTree, where everybody starts): the group switch's first segment.
  const [railChoice, setRailChoice] = useState<boolean>();
  useEffect(() => setRailChoice({ true: true, false: false }[localStorage.getItem(RAIL_KEY) ?? ""]), []);
  // An organisation shows its apps' rail unless its member put it away; a home starts without.
  const showRail = railChoice ?? organisationHere;
  // How many people the organisation has, for the panel's card. Once per
  // workspace; a home has only its person, and a failure only leaves it out.
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const workspaceID = user && !isHome({ kind: user.workspace_kind }) ? user.tenant_id : undefined;
  useEffect(() => {
    if (!workspaceID) {
      setMemberCount(null);
      return;
    }
    let alive = true;
    void api
      .getOrganisationDashboard()
      .then((d) => {
        if (alive) setMemberCount(d.members);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [workspaceID]);

  const apps = useMemo<AppNav[]>(() => {
    const groups = new Map<string, MenuItem[]>();
    // An app the shell presents as part of itself rather than as a tile in
    // the rail — the organisation app claims it in its own manifest — has its
    // groups drawn in Platform's panel, after Platform's own, as the app named
    // them. The screens are still the module's: the server sends them only
    // when the app is installed and enabled, which is what keeps the links
    // honest. Without Platform there is nothing to fold into, and a chrome app
    // gets a tile of its own like any other.
    const orgProfile = menus.some((m) => m.app_id === PLATFORM_APP);
    const chrome = orgProfile ? menus.filter((m) => m.app_chrome && m.app_id !== PLATFORM_APP) : [];
    const folded: MenuItem[] = chrome.map((m) => ({
      ...m,
      app_id: PLATFORM_APP,
      app_chrome: false,
      order: m.parent_id ? m.order : 100 + m.order,
    }));
    // An app's settings rows (place "settings") stay in its own panel's «Тохиргоо» (panelMenus), not
    // Platform's; its Inbox and Outbox screens are tabs of the platform's (portals/me/home/inbox, outbox).
    const own = menus.filter((m) => !(PLACES.includes(m.place ?? "") && (orgProfile || m.place !== "settings")));
    [...own.filter((m) => m.app_id && !(orgProfile && m.app_chrome)), ...folded].forEach((m) =>
      groups.set(m.app_id!, [...(groups.get(m.app_id!) || []), m]),
    );
    // An app with nothing to link to is dropped rather than rendered: the tile
    // is built from its first linkable entry, and a group heading alone would
    // have made that undefined.
    return [...groups.entries()]
      .flatMap(([id, items]) => {
        const sorted = items.sort((a, b) => a.order - b.order),
          first = sorted.find((item) => item.path || httpUrl(item.external_url));
        if (!first) return [];
        return [
          {
            id,
            name: first.app_name || first.label || id,
            short: first.app_short_name,
            icon: first.app_icon || first.icon,
            path: first.path || httpUrl(first.external_url)!,
            externalUrl: first.path ? undefined : httpUrl(first.external_url),
            order: first.app_order || UNORDERED,
            chrome: !!first.app_chrome,
            menus: sorted,
          },
        ];
      })
      .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  }, [menus]);
  const badgeCounts = useBadgeCounts(menus.map((m) => m.badge));
  // A tile counts each of its app's badges once, however many rows name it.
  const appCount = (app: AppNav) => [...new Set(app.menus.map((m) => m.badge))].reduce((n, b) => n + ((b && badgeCounts[b]) || 0), 0);
  // A home is named after the person, whose name the account menu already shows.
  const tenantLabel = isHome({ kind: user?.workspace_kind }) ? t("web.label.my_home") : user?.tenant_name || brand.name;
  // No fallback: an app that owns no part of this route is not this page's
  // app, whichever it is. The profiles used to stand in here, which made them
  // built-ins in all but name; the App Store is the one built-in now.
  // The person's own screens under /me (the App Store, e-ID…) are
  // in no app's menu — the server sends a home no store app — so they stand
  // under Platform's panel, not an empty one. So does an organisation's /apps.
  // The app whose entry matches longest owns the page: Platform's App Store row
  // is /apps, and every app's screens are under /apps/<slug>, so the first app
  // with any match would put «Тохиргоо › Апп Дэлгүүр» over each of them.
  // Every entry counts, an app's placed ones too (its Inbox screen is still its page).
  const owner = currentPath(
    pathname,
    menus.map((m) => m.path || ""),
  );
  // An app's root (/apps/<slug>) no entry names is still the app's, not the App Store's.
  const appRoot = pathname.match(/^\/apps\/[^/]+/)?.[0];
  const ownerApp =
    appRoot && owner.length < appRoot.length
      ? menus.find((m) => m.path && isUnder(m.path, appRoot))?.app_id
      : owner
        ? menus.find((m) => m.path === owner)?.app_id
        : undefined;
  const pageApp =
    (ownerApp && apps.find((app) => app.id === ownerApp)) ||
    ((isUnder(pathname, "/account") || isUnder(pathname, "/apps")) && apps.find((app) => app.id === PLATFORM_APP)) ||
    null;
  const selected = pageApp;
  // Without the rail an app's menu is a panel of its own (AppsTree → AppPanelHead): the page's app opens it.
  const [drill, setDrill] = useState<string>();
  useEffect(() => setDrill(pageApp && pageApp.id !== PLATFORM_APP ? pageApp.id : undefined), [pageApp]);
  // Тохиргоо бусад аппуудын эгнээнд биш, rail-ийн ёроолд өөрийн tile-тай
  // зогсдог. Агуулга нь эрхээс хамаарна (байгууллагад App Store —
  // admin-д; хандалт ба холболтууд самбарын бүлэгт), тиймээс сервер илгээгээгүй бол tile ч үгүй.
  const storeApp = apps.find((app) => app.id === STORE_APP);
  const storeActive = !!storeApp && selected?.id === STORE_APP;
  const tiles = [
    ...apps
      .filter((app) => app.id !== STORE_APP)
      .map((app) => ({
        id: app.id,
        href: app.path,
        external: !!app.externalUrl,
        active: !storeActive && selected?.id === app.id,
        label: app.name,
        short: app.short,
        icon: <MenuIcon name={app.icon} />,
        badge: <CountBadge count={appCount(app)} className="absolute -top-1 -right-1" />,
      })),
    ...(storeApp
      ? [
          {
            id: "store",
            href: storeApp.path,
            external: false,
            active: storeActive,
            label: storeApp.name,
            short: storeApp.short,
            icon: <MenuIcon name={storeApp.icon || "settings"} />,
          },
        ]
      : []),
  ];
  // Platform is the ground the apps stand on, not one of them: it gets no
  // tile of its own in either design. Its first screen (the dashboard) is
  // "home" — the rail's brand mark, the way back, a phone's first tab.
  const platform = apps.find((app) => app.id === PLATFORM_APP);
  const inApp = !!selected && selected.id !== PLATFORM_APP;
  useEffect(() => {
    if (!inApp || homeKind || !user?.is_admin) return;
    void api
      .getStoreApps()
      .then((list) =>
        setStoreVersions(Object.fromEntries(list.filter((app) => app.installed).map((app) => [app.id, app.installed_version ?? ""]))),
      )
      .catch(() => {});
  }, [inApp, homeKind, user?.is_admin]);
  // The App Store is an organisation's «Тохиргоо» group's last row (/apps, backend workspace/menu); a home
  // has none. The shell draws no row of its own.
  const homeHref = platform?.path || "/";
  const appTiles = tiles.filter((tile) => tile.id !== PLATFORM_APP);
  const homeTile: Tile = {
    id: PLATFORM_APP,
    href: homeHref,
    external: false,
    active: selected?.id === PLATFORM_APP,
    label: t("web.label.home"),
    icon: <House />,
  };
  const searchIndex = useMemo(
    () =>
      apps.flatMap((app) => app.menus.filter((m) => m.path).map((m) => ({ label: m.label, app: app.name, path: m.path!, icon: m.icon }))),
    [apps],
  );
  const results = query.trim()
    ? searchIndex.filter((x) => (x.label + " " + x.app).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0, 8)
    : [];
  const searchEmpty = !!query.trim() && results.length === 0;
  const go = (path: string) => {
    router.push(path);
    setQuery("");
    setShellSearchOpen(false);
  };

  // The app rail, or every app in the panel's tree: the switch's first segment, and the platform's mark (shell/brand-foot).
  const toggleRail = () => (localStorage.setItem(RAIL_KEY, String(!showRail)), setRailChoice(!showRail));
  const railMark = { open: showRail, toggle: toggleRail, label: t("web.action.toggle_rail") };
  const railButton = (
    <IconButton
      aria-label={t("web.action.toggle_rail")}
      aria-pressed={showRail}
      icon={<LayoutGrid />}
      className={cn("size-full rounded-[8px] [&_svg]:size-4", showRail ? "border border-line text-accent" : "text-subtle")}
      onClick={toggleRail}
    />
  );
  const foldButton = (
    <IconButton
      aria-label={t("web.action.fold_panel")}
      aria-expanded={panelOpen}
      icon={<PanelLeft />}
      className={cn(
        panelOpen
          ? "size-full rounded-[8px] text-subtle hover:bg-background-muted hover:text-foreground [&_svg]:size-4"
          : "size-9 rounded-[10px] text-subtle hover:bg-background-muted hover:text-foreground",
        "shrink-0",
      )}
      onClick={togglePanel}
    />
  );
  function togglePanel() {
    if (window.matchMedia("(min-width:1024px)").matches) {
      setPanelOpen((v) => {
        localStorage.setItem("gerege_sidebar_open", String(!v));
        return !v;
      });
    } else setMobileOpen((v) => !v);
  }
  // Only the groups on screen. Expand-all on the Documents menu should not
  // silently reopen everything the operator shut on Billing — the button says
  // what it does to the panel in front of them, and nothing else.
  // Platform's panel has every installed app's groups between its own two
  // («Байгууллага» / «Миний гэр», then «Тохиргоо»); an app's tile shows only its own.
  // An app's own panel ends with its settings (place "settings"), the platform's «Тохиргоо» rows elsewhere.
  const appMenus = useCallback(
    (selected: AppNav): MenuItem[] => {
      // The app's own Inbox and Outbox screens (place "inbox", "outbox") lead its first group. «Үйл ажиллагаа» and
      // «Үйлчилгээ» are Platform's, on its own tile: no copy in every app's panel.
      const lead = selected.menus.filter((m) => !m.parent_id).sort((a, b) => a.order - b.order)[0];
      const lift = (m: MenuItem) => m.app_id === selected.id && m.path && /^(in|out)box$/.test(m.place ?? "");
      const shared = lead ? menus.filter(lift).map((m) => ({ ...m, parent_id: lead.id, order: -10 })) : [];
      const rows = menus.filter((m) => m.app_id === selected.id && m.place === "settings" && m.path);
      if (!rows.length) return [...shared, ...selected.menus];
      const group = `${selected.id}:settings`;
      return [
        ...shared,
        ...selected.menus,
        {
          ...rows[0],
          id: group,
          parent_id: undefined,
          path: undefined,
          external_url: undefined,
          label: t("web.menu.settings"),
          icon: "settings",
          order: 1e6,
        },
        ...rows.map((m) => ({ ...m, parent_id: group })),
      ];
    },
    [menus, t],
  );
  // Platform is a built-in app with its own tile: its panel is the workspace's own menu, each app's is on its tile.
  // Without the rail the panel is Platform's, every app in its tree.
  const panelMenus = useMemo(
    () => (!showRail ? platform?.menus || [] : !selected ? [] : selected.id === PLATFORM_APP ? selected.menus : appMenus(selected)),
    [showRail, platform, selected, appMenus],
  );
  const visibleGroups = panelMenus.filter((m) => !m.parent_id).map((m) => m.id);
  // The current page and its group, which the closed and accordion modes keep open (no app selected: no menus, "").
  const here = currentPath(
    pathname,
    panelMenus.map((m) => m.path || ""),
  );
  const current = panelMenus.find((m) => m.path && m.path === here);
  // Which groups are shut, and how: open / closed / accordion (src/shell/group-mode.ts).
  const groups = useGroupMode(GROUPS_KEY, visibleGroups, current && (current.parent_id ?? current.id));
  // Per panel (desktop, drawer): the whole menu fits open, so every group is open whatever the mode.
  const [menuFits, setMenuFits] = useState<Record<string, boolean>>({});
  // resetAccess before navigating: /login is a client-side route, so the cached
  // identity would otherwise still be the signed-out user's when the next
  // person signs in at this tab.
  // Гарсан хүнийг нүүр хуудас угтана, нэвтрэх дэлгэц биш. Нэвтрэх дэлгэц бол
  // тэр хүний дөнгөж сая орхисон зүйл рүү буцах хаалга — гарлаа гэж хэлсэн
  // хүнд түүнийг шууд харуулах нь "үнэхээр гарах уу?" гэж дахин асуусантай
  // адил. Нүүр хуудас өөрөө e-ID нэвтрэлт болон толгойн "Нэвтрэх" холбоос
  // хоёуланг агуулдаг тул буцаж орох зам хаагдахгүй.
  //
  // Төхөөрөмжийн domain шугам дээр `/` нь тухайн шугамын нүүр рүү шилждэг
  // (proxy.ts), тиймээс энэ нэг зам хоёр орчинд зөв утгатай.
  //
  // push биш replace: push үлдээвэл Back дарахад дөнгөж сая гарсан хамгаалалттай
  // хуудас руу буцаж, тэндээс 401 аваад яг тэр нэвтрэх дэлгэц рүү шидэгдэнэ.
  //
  // Холбоосон суулгац дээр гарах нь энд дуусдаггүй: провайдер өөрийн session-ээ
  // хэвээр барьж байгаа тул "гарлаа" гээд "нэвтрэх" дарахад шууд буцаж ороход
  // хүн гарсан гэж үзэхгүй. Тиймээс сервер end_session_url буцаавал хөтчийг
  // тийш нь илгээнэ — провайдер өөрийнхөө session-ийг хааж, бүртгэлтэй
  // post-logout хаягаар нь энэ суулгац руу буцаана.
  // (shell/sign-out, which the phone's settings call too)
  const logout = () => signOut((href) => router.replace(href));
  const brandTitle = inApp ? selected!.name : tenantLabel;
  // The drawer's strip of apps: home first, then the apps.
  const mobileTiles = [homeTile, ...appTiles];

  if (isPublic)
    return (
      <>
        <ReturnBar />
        {children}
      </>
    );
  if (loading) return <ShellLoading />;
  if (loadFailed && !user)
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4">
        <Alert variant="danger" live className="max-w-md">
          {t("base.error.network")}
        </Alert>
        <Button
          variant="primary"
          onClick={() => {
            resetAccess();
            setLoading(true);
            setAuthNonce((n) => n + 1);
          }}
        >
          <RefreshCw aria-hidden />
          {t("base.action.retry")}
        </Button>
      </div>
    );

  const skipLink = (
    <a
      href="#main"
      className="sr-only focus:not-sr-only focus:absolute focus:inset-s-2 focus:top-2 focus:z-tooltip focus:rounded-md focus:bg-popover focus:px-3 focus:py-2 focus:text-sm focus:text-foreground focus:shadow-lg"
    >
      {t("web.action.skip_to_content")}
    </a>
  );
  const banners = (
    <>
      {skipLink}
      <ReturnBar />
      <ImpersonationBanner active={!!user?.impersonated} />
      <PlatformNotices notices={user?.notices} />
    </>
  );
  // The mark used to arrive as a static import, which gave it a hashed,
  // permanently cacheable URL and made it part of the build. A logo the build
  // owns is a logo no deployment can change, so it is an address now — see
  // src/shared/brand.ts.
  // The deployment's own mark, whichever design is chosen: the mark names the
  // product, and a generic building in its place named nothing.
  const tenantMark = (
    <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
      <Building2 className="size-4" aria-hidden />
    </span>
  );
  const role = user
    ? [
        t(homeKind ? "web.role.owner" : user.is_admin ? "web.role.admin" : "web.role.member"),
        memberCount !== null && t("web.label.members_n", { n: memberCount }),
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  // Where you are: the platform, the app, the screen — each once (here, current: above).
  // The workspace is named by the panel's card above: the trail is the menu's group, then the page — the
  // headingless first rows too («Хувь хүн» / «Байгууллага»).
  // Without the rail the panel is Platform's even on an app's page: the trail reads the app's own menu then.
  const trail = inApp && !showRail ? appMenus(selected!) : panelMenus;
  const page =
    inApp && !showRail
      ? trail.find(
          (m) =>
            m.path &&
            m.path ===
              currentPath(
                pathname,
                trail.map((x) => x.path || ""),
              ),
        )
      : current;
  const group = trail.find((m) => m.id === page?.parent_id)?.label;
  const crumbs = [inApp ? selected!.name : undefined, group, page?.label].filter((c, i, all): c is string => !!c && all.indexOf(c) === i);
  const panelHeader = (
    <PanelHeader
      title={brandTitle}
      icon={selected ? <MenuIcon name={selected.icon} /> : <LayoutGrid />}
      allOpen={!groups.expandsAll}
      onToggleAll={visibleGroups.length > 1 ? groups.toggleAll : undefined}
    />
  );
  // Platform's App Store row: «Апп нэмэх» at the end of the apps, in the panel's tree or as the rail's last tile.
  const store = platform?.menus.find((m) => m.icon === "store" && m.path);
  const addLabel = store ? (homeKind ? t("web.action.add_app") : store.label) : "";
  // The bar's sections, as the person's board has its own (portals/me/board/frame): the organisation's own rows
  // («Нүүр», «Харилцагчид», «Үйлчилгээ»), its apps, and «Удирдлага». The panel under them lists the chosen
  // section's screens only.
  const topRows = (platform?.menus ?? []).filter((m) => m.parent_id === "platform_modules" && m.path).sort((a, b) => a.order - b.order);
  const manageGroup = platform?.menus.find((m) => m.id === "settings_modules");
  // «Удирдлага»'s rows, the App Store last among them: where an administrator installs apps.
  const manageRows = (platform?.menus ?? []).filter((m) => m.parent_id === "settings_modules" && m.path);
  // No «Аппууд»: an installed app is a section of the bar under its own name, its screens the panel's
  // (its services are «Үйлчилгээ»'s rows, its settings «Удирдлага»'s, by the places it declares).
  const appSections = apps.filter((app) => app.id !== PLATFORM_APP && app.id !== STORE_APP && app.path && !app.externalUrl);
  const onRow = (m: MenuItem) => !!m.path && isUnder(pathname, m.path);
  const section: string =
    inApp && selected
      ? selected.id
      : manageRows.some(onRow)
        ? "manage"
        : (topRows.filter(onRow).sort((a, b) => b.path!.length - a.path!.length)[0]?.id ?? topRows[0]?.id ?? "");
  const sections: { id: string; label: string; href: string }[] = [
    ...topRows.map((m) => ({ id: m.id, label: m.label, href: m.path! })),
    // With the rail the apps are its tiles, not again the bar's sections.
    ...(showRail ? [] : appSections.map((app) => ({ id: app.id, label: app.name, href: app.path }))),
    ...(manageGroup && manageRows[0] ? [{ id: "manage", label: manageGroup.label, href: manageRows[0].path! }] : []),
  ];
  // An organisation's bar has them (a person's home is the board's); with the rail the panel is the app's, as before.
  // A phone has no bar sections: its drawer (slot "drawer") lists everything, as before.
  const sectioned = !homeKind && !workAreaOnly && sections.length > 1;
  // The organisation's own sections each have their screens, as the person's board's have («Нүүр» › Тойм, Тайлан):
  // the panel under the bar lists the chosen one's — never the bar's sections again.
  const slug = user?.tenant_slug;
  const sectionScreens = orgSectionScreens(slug, t, menus);
  const sectionRow = topRows.find((m) => m.id === section);
  const sectionMenus: MenuItem[] = sectionRow
    ? [
        { ...sectionRow, parent_id: undefined, path: undefined, id: `section:${section}` },
        ...(sectionScreens[section] ?? [{ label: sectionRow.label, path: sectionRow.path!, icon: sectionRow.icon }]).map((row, i) => ({
          ...sectionRow,
          id: `section:${section}:${i}`,
          parent_id: `section:${section}`,
          label: row.label,
          path: row.path,
          icon: row.icon,
          order: i,
        })),
      ]
    : [];
  // The section's head over its screens, as the person's board's menu has one: its name.
  const sectionHead = sectioned ? (
    <MenuHead title={sections.find((item) => item.id === section)?.label ?? ""} sub={sectionNote(section, t)} />
  ) : null;
  // The work area's title is the left menu's row, on that row's own path (shared/board-side ScreenName).
  const screenRows: MenuItem[] = !sectioned
    ? []
    : sectionRow
      ? sectionMenus
      : section === "manage"
        ? manageRows
        : selected && selected.id !== PLATFORM_APP
          ? appMenus(selected)
          : [];
  const bare = (path = "") => path.replace(/\/+$/, "") || "/"; // the site's URLs end in a slash (trailingSlash)
  const screenName = screenRows.find((m) => m.path && bare(m.path) === bare(pathname))?.label;
  const panel = (onNavigate?: () => void, slot = "panel") => {
    const draw = (list: MenuItem[], all = false, bare = false) => (
      <AppMenuGroups
        bare={bare}
        menus={list}
        pathname={pathname}
        closedGroups={all || menuFits[slot] ? [] : groups.closedGroups}
        onToggle={all || menuFits[slot] ? () => {} : groups.toggle}
        onNavigate={onNavigate}
        counts={badgeCounts}
      />
    );
    // A section's screens with the rail or without (a page no app owns, Тайлан, still has its menu). Platform's panel: its own rows, «Аппууд» (each app a row opening onto its
    // menu; with the rail they are its tiles instead, «Апп нэмэх» the last), then «Тохиргоо».
    const top = (m: MenuItem) => m.id === "platform_modules" || m.parent_id === "platform_modules";
    const others = apps.filter((app) => app.id !== PLATFORM_APP && app.id !== STORE_APP);
    const items = others.map((app) => ({ id: app.id, name: app.name, icon: <MenuIcon name={app.icon} /> }));
    const drilled = !showRail && others.find((app) => app.id === drill);
    return (
      (selected || !showRail || (sectioned && slot === "panel" && (sectionRow || section === "manage"))) && (
        <MenuFits onChange={(fits) => setMenuFits((all) => (all[slot] === fits ? all : { ...all, [slot]: fits }))}>
          {showRail && selected && selected.id !== PLATFORM_APP ? (
            draw(panelMenus)
          ) : drilled ? (
            <>
              <AppPanelHead
                app={items.find((app) => app.id === drilled.id)!}
                back={t("web.action.back")}
                onBack={() => setDrill(undefined)}
              />
              {draw(appMenus(drilled), true)}
            </>
          ) : sectioned && slot === "panel" && section === "manage" ? (
            // «Удирдлага»: its rows alone.
            <>
              {sectionHead}
              {draw(
                panelMenus.filter((m) => !top(m) && m.id !== "platform_modules"),
                false,
                true,
              )}
            </>
          ) : sectioned && slot === "panel" && sectionRow ? (
            // The organisation's own sections: the chosen one's screens.
            <>
              {sectionHead}
              {draw(sectionMenus, true, true)}
            </>
          ) : sectioned && slot === "panel" && selected && selected.id !== PLATFORM_APP ? (
            // An app's section: its own screens.
            <>
              {sectionHead}
              {draw(appMenus(selected), false, true)}
            </>
          ) : (
            <>
              <div className="[&>section>h3]:hidden">{draw(panelMenus.filter(top), true)}</div>
              {!showRail && (
                <AppsTree
                  apps={items}
                  activeId={pageApp?.id}
                  label={t(homeKind ? "web.label.my_apps" : "web.label.apps")}
                  onOpen={setDrill}
                  add={store && { href: store.path!, label: addLabel }}
                />
              )}
              {draw(panelMenus.filter((m) => !top(m) && m !== store))}
            </>
          )}
          {slot === "panel" && <div id={MENU_FILTERS} />}
        </MenuFits>
      )
    );
  };
  // How the groups open: in the panel's foot, the row the version took before it moved to the
  // work area's corner (WorkAreaMark). On every panel, one group or many: the foot does not change shape.
  const groupSwitch = (slot = "panel", extra?: React.ReactNode, lead?: React.ReactNode) => (
    <GroupModeSwitch {...{ mode: groups.mode, onChange: groups.setMode, fits: menuFits[slot], lead, extra }} />
  );

  // The bar's search over every screen in the menu, ⌘K to reach it: wide in
  // the v2 bar, short and pushed to the end in the classic one.
  const searchBox = (className: string) => (
    <div className={cn("relative min-w-0 max-md:hidden", className)}>
      <label className="flex h-[42px] items-center gap-2.5 rounded-[12px] border border-line bg-background-subtle px-3 text-sm text-subtle">
        <Search className="size-4 shrink-0" aria-hidden />
        <input
          ref={searchInput}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("web.view.global_search")}
          aria-label={t("base.action.search")}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results[0]) go(results[0].path);
            if (e.key === "Escape") {
              setQuery("");
              setSearchShown(false);
            }
          }}
          onBlur={() => {
            if (!query) setSearchShown(false);
          }}
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls={searchListId}
          aria-autocomplete="list"
          className="min-w-0 flex-1 bg-transparent text-foreground outline-none"
        />
        {!query && (
          <kbd aria-hidden className="rounded-[6px] border border-line bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold">
            ⌘K
          </kbd>
        )}
      </label>
      {(results.length > 0 || searchEmpty) && (
        <div
          id={searchListId}
          role={results.length > 0 ? "listbox" : undefined}
          className="absolute inset-x-0 top-full z-dropdown mt-1 rounded-[14px] border border-line bg-popover p-1 shadow-md"
        >
          {results.length > 0 ? (
            results.map((item, i) => (
              <button
                key={item.path}
                type="button"
                role="option"
                aria-selected={i === 0}
                onClick={() => go(item.path)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-[10px] px-3 py-2 text-start text-sm outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
                  i === 0 && "bg-background-muted",
                )}
              >
                <span className="shrink-0 text-accent">
                  <MenuIcon name={item.icon} className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate font-semibold text-foreground">
                  {item.app === platform?.name ? item.label : `${item.app} › ${item.label}`}
                </span>
              </button>
            ))
          ) : (
            <p role="status" className="px-3 py-2 text-sm text-subtle">
              {t("web.message.search_empty")}
            </p>
          )}
        </div>
      )}
    </div>
  );

  // Бүрхүүл дотор ба төхөөрөмжийн domain шугам дээр: толгой хэсэг ба мобайл
  // навигаци зурагдахгүй — хайлт, хэрэглэгч, нэвтрэлт, цонхны үйлдлүүдийг
  // native тал эзэмшинэ. Хажуугийн цэс нь ЭНД үлдэнэ: тэр бол ажлын мужийн
  // доторх навигаци бөгөөд аль апп идэвхтэй, ямар эрхтэй, ямар хэлээр гэдгийг
  // web тал аль хэдийн мэддэг.
  // A distribution's own screens (ownsPath) draw their frame themselves.
  if (ownsPath(pathname))
    return (
      <BoardAccount user={user} onLogout={logout}>
        {banners}
        {children}
      </BoardAccount>
    );
  // «Work» (/work, src/features/work): a dashboard of its own, in a frame of its own.
  // First, before the device lines. An app (macOS, Windows, iOS, Android) is Work: every page it opens is in Work's frame.
  // The kiosk is a line of its own, not an app.
  if (/^\/work(\/|$)/.test(pathname) || (shell && shell.formFactor !== "kiosk"))
    return React.createElement(WorkShell, { user, onLogout: logout, top: banners }, children);
  if (workAreaOnly)
    return (
      <div data-modern-frame className="flex h-dvh flex-col overflow-hidden bg-[var(--c-ground)] text-foreground">
        {skipLink}
        <ReturnBar />
        <ImpersonationBanner active={!!user?.impersonated} />
        <RibbonBar
          selected={selected}
          brandTitle={brandTitle}
          user={user}
          tenant={
            <TenantSwitcher current={user?.tenant_id} currentName={tenantLabel}>
              {tenantMark}
            </TenantSwitcher>
          }
          onSearch={() => setShellSearchOpen(true)}
          onLogout={logout}
        />
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <AppRail tiles={[homeTile, ...appTiles]} label={t("web.label.apps")} always />
          <Sidebar
            aria-label={t("web.label.app_menu")}
            header={panelHeader}
            footer={groupSwitch() || undefined}
            className="flex h-auto [&>button:last-child]:hidden"
          >
            {panel()}
          </Sidebar>
          <main id="main" data-work-area tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-4 outline-none">
            {children}
          </main>
        </div>
        <WorkareaFooter />
        {/* Native толгой хэсгээс ирсэн хайлтын query-г харуулах давхарга. */}
        <CommandDialog
          open={shellSearchOpen}
          onOpenChange={(open) => {
            setShellSearchOpen(open);
            if (!open) setQuery("");
          }}
          title={t("web.view.search_placeholder")}
        >
          <CommandInput value={query} onValueChange={setQuery} placeholder={t("web.view.search_placeholder")} />
          <CommandList>
            {/* Only once something was typed: an empty palette is not a search that found nothing. */}
            {searchEmpty && <CommandEmpty>{t("web.message.search_empty")}</CommandEmpty>}
            {results.map((item) => (
              <CommandItem key={item.path} value={`${item.label} ${item.app}`} onSelect={() => go(item.path)}>
                <span className="text-accent">
                  <MenuIcon name={item.icon} className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                <span className="truncate text-xs text-foreground-muted">{item.app}</span>
              </CommandItem>
            ))}
          </CommandList>
        </CommandDialog>
      </div>
    );

  // The person's portal: at home every screen stands in the board's frame, the account menu in its bar.
  // An organisation's screens are the workspace shell's, below.
  if (homeKind)
    return (
      <BoardAccount user={user} onLogout={logout}>
        {banners}
        <BoardShell pathname={pathname} menus={menus}>
          {children}
        </BoardShell>
      </BoardAccount>
    );

  // A phone: the mobile prototype's frame (shell/workspace-phone), whichever design the desktop is in.
  if (phone)
    return (
      <Suspense fallback={null}>
        <WorkspacePhone
          admin={!!user?.is_admin}
          person={homeKind}
          tenant={{ id: user?.tenant_id, slug: user?.tenant_slug, name: tenantLabel }}
          user={{ name: user?.name, email: user?.email }}
          apps={appTiles.map((tile) => ({
            ...tile,
            // The app's own screens, as the sidebar lists them: a row each under the app's.
            links: (apps.find((app) => app.id === tile.id)?.menus ?? [])
              .filter((m) => m.parent_id && m.path)
              .map((m) => ({ href: m.path!, label: m.label })),
          }))}
          memberCount={memberCount}
          platformMenus={platform?.menus ?? []}
          onLogout={() => void logout()}
          banners={banners}
        >
          {children}
        </WorkspacePhone>
      </Suspense>
    );

  // The frame is exactly one screen tall and only <main> scrolls. It used to be
  // min-h-dvh, so a long page scrolled the document: the rail went up with the
  // content and slid under the header, instead of staying where it was.
  return (
    <div data-modern-frame className="flex h-dvh flex-col overflow-hidden bg-[var(--c-ground)] text-foreground">
      {banners}
      <div className="flex min-h-0 flex-1">
        {/* Dual shell, the top bar over the content only. The rail's mark switches organisations; Platform is its first tile. */}
        {showRail && (
          <AppRail
            tiles={[...tiles.filter((tile) => tile.id === PLATFORM_APP), ...appTiles]}
            store={
              store && {
                id: "add-app",
                href: store.path!,
                external: false,
                active: pathname === store.path,
                label: addLabel,
                icon: <Plus />,
              }
            }
            label={t("web.label.apps")}
            edge={<BrandMark rail={{ ...railMark, open: true }} />}
            brand={
              <Link href={homeHref} className="rounded-[12px]">
                {/* eslint-disable-next-line @next/next/no-img-element -- the logo URL is runtime's; the mark leads home (Тойм) */}
                <img src={brand.logoUrl} width={40} height={40} alt={t("board.home")} className="size-10 shrink-0 rounded-[12px]" />
              </Link>
            }
          />
        )}
        {/* The library's rail is `hidden md:flex`; this shell promotes the
          breakpoint to lg and serves a drawer below it. Beside a rail the
          panel is fixed-width, so its own collapse control is hidden — the
          rail already is the icon tier. */}
        <Sidebar
          aria-label={t("web.label.app_menu")}
          header={
            // As the Easy board's bar (portals/me/board/frame.tsx): an organisation's letters and its name over
            // the rest (role, members); the platform's logo and name only in a person's own, over «Хувь хүн · Эзэн».
            // In an organisation the card is the switcher to another one; going home stays the profile dropdown's card
            // (UserMenu).
            homeKind ? (
              <div className="flex min-w-0 items-center gap-2.5">
                {/* The person's own workspace: their letters and name (the platform's is the panel's foot, shell/brand-foot). */}
                <span className="initials grid size-10 shrink-0 place-items-center text-xs">{initialsOf(user?.name ?? "")}</span>
                <span className="flex min-w-0 flex-col leading-tight">
                  <b className="truncate text-[length:var(--fs-nav)] font-bold text-foreground">{user?.name || brand.shortName}</b>
                  <span className="truncate text-xs text-subtle">{[tenantLabel, role].filter(Boolean).join(" · ")}</span>
                </span>
              </div>
            ) : (
              <TenantSwitcher current={user?.tenant_id} currentName={tenantLabel} variant="panel" sub={role}>
                {/* The organisation's letters, as its card in the account menu. */}
                <span aria-hidden className="initials grid size-9 shrink-0 place-items-center text-xs">
                  {initialsOf(tenantLabel)}
                </span>
              </TenantSwitcher>
            )
          }
          footer={<PanelFoot rail={homeKind ? undefined : railMark}>{groupSwitch("panel", foldButton, railButton)}</PanelFoot>}
          className={cn(
            "h-auto w-72 bg-surface md:hidden [&>button:last-child]:hidden [&>div:first-child]:h-[68px] [&>div:first-child]:border-line [&>div:first-child]:px-3 [&_[data-menu-head]]:-mt-2",
            panelOpen && "lg:flex",
          )}
        >
          {panel()}
        </Sidebar>
        {/* Folded, from lg: the panel's icons rather than nothing. */}
        {!panelOpen && selected && (
          <MiniPanel
            foot={foldButton}
            tree={menuTree(panelMenus, pathname)}
            label={t("web.label.app_menu")}
            mark={
              <span aria-hidden className="initials grid size-10 place-items-center text-xs">
                {initialsOf(tenantLabel)}
              </span>
            }
          />
        )}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <TopNav
            className="h-[72px] shrink-0 gap-5 border-transparent bg-transparent px-5 max-sm:px-4 lg:grid-cols-[minmax(0,1fr)_280px_minmax(0,1fr)]"
            logo={
              <div className="flex min-w-0 items-center gap-2">
                {/* Below lg the drawer; from lg the panel folds from its foot (foldButton). */}
                <IconButton
                  ref={drawerTrigger}
                  aria-label={t("web.action.toggle_menu")}
                  aria-expanded={mobileOpen}
                  icon={<HamburgerIcon />}
                  className={cn(BOXED, "lg:hidden")}
                  onClick={togglePanel}
                />
                {/* Which app the panel shows: the trail the dual shell's bar carries.
            Named here once — the panel below it lists only the screens. */}
                {/* The bar's sections from lg (the trail below it); the panel lists the chosen one's screens. */}
                {sectioned ? (
                  <nav
                    aria-label={t("board.switch")}
                    className="ms-2 hidden items-center gap-1 rounded-[16px] border border-line bg-surface p-1 shadow-xs lg:flex"
                  >
                    {sections.map((item) => (
                      <Link
                        key={item.id}
                        href={item.href}
                        data-bar-section
                        aria-current={item.id === section ? "page" : undefined}
                        className={cn(
                          "flex h-10 items-center rounded-[12px] px-3.5 text-[length:var(--t-14)] font-bold whitespace-nowrap",
                          "outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                          item.id === section ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                ) : null}
                <nav
                  aria-label={t("web.label.breadcrumb")}
                  className={cn("ms-1 hidden min-w-0 items-center gap-2 text-sm sm:flex", sectioned && "lg:hidden")}
                >
                  {crumbs.map((crumb, i) =>
                    i === crumbs.length - 1 ? (
                      <strong key={crumb} className="truncate text-foreground" aria-current="page">
                        {crumb}
                      </strong>
                    ) : (
                      <React.Fragment key={crumb}>
                        <span className="shrink-0 font-semibold text-subtle max-md:hidden">{crumb}</span>
                        <ChevronRight className="org-ghost size-3.5 shrink-0 max-md:hidden" aria-hidden />
                      </React.Fragment>
                    ),
                  )}
                </nav>
              </div>
            }
            actions={
              <>
                {searchShown ? (
                  searchBox("w-60 me-1")
                ) : (
                  <button
                    type="button"
                    onClick={() => setSearchShown(true)}
                    aria-label={t("base.action.search")}
                    title={`${t("base.action.search")} (⌘K)`}
                    className="grid size-[42px] place-items-center rounded-full! border border-line bg-surface text-foreground outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring max-md:hidden [&_svg]:size-[18px]"
                  >
                    <Search aria-hidden />
                  </button>
                )}
                {/* «Work», the assistant's dashboard of its own (/work, src/features/work): beside the bell, as the bell is drawn. */}
                <Link
                  href="/work"
                  aria-label={t("home.work.brand")}
                  title={t("home.work.brand")}
                  className="grid size-[42px] place-items-center rounded-full! border border-line bg-surface text-foreground outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
                >
                  <Sparkles aria-hidden />
                </Link>
                {/* What the person's AI assistants sent («Мессеж» › «AI-аас ирсэн»): theirs alone, beside the bell. */}
                {homeKind ? (
                  <Link
                    href="/account/messages/received"
                    aria-label={t("home.received.title")}
                    title={t("home.received.title")}
                    className="grid size-[42px] place-items-center rounded-full! border border-line bg-surface text-foreground outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
                  >
                    <BotMessageSquare aria-hidden />
                  </Link>
                ) : null}
                <NotificationBell appName={(id) => apps.find((app) => app.id === id)?.name} />
                <span aria-hidden className="mx-1.5 hidden h-7 w-px bg-line sm:block" />
                {/* An organisation's: over the right panel, as wide as it (app/shell-head.css data-account-side). */}
                <div data-account-side={homeKind ? undefined : ""} className="flex">
                  <UserMenu user={user} onLogout={logout} links={homeKind ? undefined : orgQuickLinks(manageRows, user?.tenant_slug, t)} />
                </div>
              </>
            }
          />

          {/* `relative`, so an sr-only label deep in a long page resolves against
          this pane and not the document. Below lg the 4rem tab bar is fixed
          over the page, and the padding keeps the last row above it. */}
          {/* The work area and, from lg, the right column (shared/board-side): a screen's own actions or what it picked —
              never a fixed page; with nothing in it, no column (app/board-area.css). Not beside the messenger. */}
          <div className="flex min-h-0 flex-1">
            <main
              id="main"
              data-work-area
              tabIndex={-1}
              className="@container relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 pt-4 outline-none sm:p-6 sm:pt-4 lg:mb-5 lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface lg:p-6 max-lg:pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
            >
              <ScreenName.Provider value={screenName}>{children}</ScreenName.Provider>
            </main>
            {!homeKind && user ? (
              <div
                data-side-column
                className="mx-5 mb-5 hidden w-[340px] shrink-0 overflow-y-auto rounded-[var(--r-panel)] border border-line bg-surface lg:block"
              >
                <div id={BOARD_SIDE} className="peer" />
                {/* A screen that has nothing to help with says so, under its menu row's name. */}
                <div className="peer-[:not(:empty)]:hidden">
                  <SideEmpty title={screenName ?? sections.find((item) => item.id === section)?.label ?? tenantLabel} />
                </div>
              </div>
            ) : null}
          </div>
          <WorkAreaMark name={inApp ? selected!.name : brand.name} version={inApp ? (appVersions[selected!.id] ?? "") : undefined} />
        </div>
      </div>

      {/* Below lg the rail and the panel slide in together as a drawer. Escape,
        the backdrop and the focus trap are the Sheet's; a destination chosen
        inside it closes it, a tile only switches the panel. */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" showClose={false} aria-describedby={undefined} returnFocusTo={drawerTrigger} className="w-72 p-0">
          <SheetTitle className="sr-only">{t("web.label.app_menu")}</SheetTitle>
          <Sidebar
            aria-label={t("web.label.app_menu")}
            header={<ModuleStrip tiles={mobileTiles} label={t("web.label.apps")} />}
            footer={groupSwitch("drawer") || undefined}
            className="flex h-full w-full border-r-0 [&>button:last-child]:hidden"
          >
            <div className="border-b border-border px-3 pb-3">{panelHeader}</div>
            {panel(() => setMobileOpen(false), "drawer")}
          </Sidebar>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/**
 * Ажлын мужийн толгойн мөр — зөвхөн бүрхүүл ба төхөөрөмжийн шугам дээр.
 *
 * Хөтчийн 3.5rem өндөртэй толгой хэсгийг орлоно: тэнд байсан брэнд, tenant,
 * хайлт, хэрэглэгч дөрвүүлээ энэ 2.5rem мөрөнд багтана. Native тал цонхны
 * үйлдлүүд болон нэвтрэлтийг өөрөө эзэмшдэг тул давхардуулах шаардлагагүй.
 */
function RibbonBar({
  selected,
  brandTitle,
  user,
  tenant,
  onSearch,
  onLogout,
}: {
  selected: AppNav | null;
  brandTitle: string;
  user: Identity | null;
  tenant: React.ReactNode;
  onSearch: () => void;
  onLogout: () => void;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  return (
    <div className="z-sticky flex h-10 shrink-0 select-none items-center justify-between gap-3 border-b border-border bg-background-subtle px-4 text-xs">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-accent [&_svg]:size-4">{selected ? <MenuIcon name={selected.icon} /> : <LayoutGrid />}</span>
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="font-semibold text-foreground">{brand.name}</span>
          <span className="text-foreground-subtle">/</span>
          <span className="truncate font-semibold text-accent">{brandTitle}</span>
        </div>
        {/* The workspace switcher, as in the browser shell's bar: the account
          menu no longer offers the list, so without it a native window could
          not change organisation at all. */}
        <span className="border-s border-border ps-2">{tenant}</span>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button variant="ghost" size="sm" onClick={onSearch} className="text-foreground-muted">
          <Search aria-hidden />
          {t("web.view.search_placeholder")}
        </Button>
        <IconButton
          aria-label={t("web.action.reload")}
          title={t("web.action.reload")}
          icon={<RefreshCw />}
          size="sm"
          onClick={() => window.location.reload()}
        />
        <NotificationBell />
        <UserMenu user={user} onLogout={onLogout} />
      </div>
    </div>
  );
}

/** Ажлын мужийн хөл. Native footer нь цонхны мөр — энэ нь ажлын мужийнх. */
function WorkareaFooter() {
  const brand = useBrand();
  return (
    <footer className="z-sticky flex h-7 shrink-0 select-none items-center justify-between border-t border-border bg-background-subtle px-4 text-xs text-foreground-muted">
      <span className="flex items-center gap-1.5 font-medium text-foreground">
        <span aria-hidden className="size-2 rounded-full bg-success" />
        <span>{brand.name}</span>
      </span>
      <span className="hidden items-center gap-1 sm:inline-flex">
        <ShieldCheck className="size-3.5 text-success" aria-hidden />
        <span>TLS</span>
      </span>
    </footer>
  );
}

/**
 * The brand mark, and the way to change which organisation you are working in.
 *
 * Which tenant a session belonged to used to be decided once, by whichever
 * membership was oldest, and somebody who works for two organisations could
 * reach only the first — signing out and back in landed them in the same one
 * again. It is the only place that offers the list — the account menu no
 * longer repeats it — so every shell variant carries one: the rail mark, the
 * sidebar header, the top bar below lg (below md the name beside the mark is
 * hidden, the mark itself is not) and the native ribbon.
 */
// The top bar's square controls: bordered, 40px, the design's 12px corner.
/**
 * The panel's heading: which app this is, and the control that folds or
 * opens every group in it. Beside the groups it acts on, rather than in the
 * header — the header is not where the groups are.
 */
function PanelHeader({
  title,
  icon,
  allOpen,
  onToggleAll,
}: {
  title: string;
  icon: React.ReactNode;
  allOpen: boolean;
  onToggleAll?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex w-full min-w-0 items-center gap-2">
      <span className="shrink-0 text-accent [&_svg]:size-5">{icon}</span>
      <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</h2>
      {onToggleAll && (
        <IconButton
          size="sm"
          onClick={onToggleAll}
          aria-expanded={allOpen}
          aria-label={allOpen ? t("web.action.collapse_all") : t("web.action.expand_all")}
          title={allOpen ? t("web.action.collapse_all") : t("web.action.expand_all")}
          icon={allOpen ? <ChevronsDownUp /> : <ChevronsUpDown />}
        />
      )}
    </div>
  );
}

/**
 * One destination. The library item wraps the router's Link so a click stays
 * a client-side navigation — the frame is a layout and must survive it.
 * Active = accent bar + weight + background, never colour alone.
 */
// The same row as a NavLink, minus the highlight: an external destination has
// no path under this application, so nothing it opens can ever be "the page
// you are on".
function ExternalNavLink({ href, icon, label }: { href: string; icon: React.ReactNode; label: string }) {
  return (
    <SidebarItem asChild tooltip={label} icon={icon} trailing={<ExternalLink className="size-3.5 shrink-0 opacity-60" aria-hidden />}>
      <ExternalAnchor href={href}>{label}</ExternalAnchor>
    </SidebarItem>
  );
}
/** An app's menu as its groups and their entries, with the entry that is the current page. */
function menuTree(menus: MenuItem[], pathname: string) {
  const roots = menus.filter((item) => !item.parent_id).sort((a, b) => a.order - b.order);
  // Decided once across the whole menu, not per link: the answer depends on
  // what the other entries claim.
  const here = currentPath(
    pathname,
    menus.map((item) => item.path || ""),
  );
  // The groups are the app's own (backend/internal/workspace/menu: grouped);
  // an entry hangs under the one its parent_id names.
  const childrenOf = (rootId: string) =>
    menus.filter((item) => item.parent_id === rootId && (item.path || httpUrl(item.external_url))).sort((a, b) => a.order - b.order);
  // A group with nothing in it — every screen in it hidden from this member —
  // is a heading over silence.
  return { here, groups: roots.map((root) => ({ root, items: childrenOf(root.id) })).filter((group) => group.items.length > 0) };
}
function AppMenuGroups({
  menus,
  pathname,
  closedGroups,
  onToggle,
  onNavigate,
  counts,
  bare,
}: {
  menus: MenuItem[];
  pathname: string;
  closedGroups: string[];
  onToggle: (id: string) => void;
  onNavigate?: () => void;
  counts: Record<string, number>;
  /** One group under the section's head, which names it: no heading of its own (MenuGroup bare). */
  bare?: boolean;
}) {
  const { here, groups } = menuTree(menus, pathname);
  return (
    <>
      {groups.map(({ root, items }) => (
        <MenuGroup
          key={root.id}
          id={root.id}
          title={root.label}
          closed={closedGroups.includes(root.id)}
          onToggle={onToggle}
          bare={bare && groups.length === 1}
        >
          {items.map((item) =>
            item.path ? (
              <React.Fragment key={item.id}>
                <NavLink
                  href={item.path}
                  active={item.path === here}
                  icon={<MenuIcon name={item.icon} />}
                  label={item.label}
                  onNavigate={onNavigate}
                  badge={<CountBadge count={item.badge ? counts[item.badge] : 0} />}
                />
                <RouteSubTabs path={item.path} here={here} onNavigate={onNavigate} />
              </React.Fragment>
            ) : (
              <ExternalNavLink key={item.id} href={httpUrl(item.external_url)!} icon={<MenuIcon name={item.icon} />} label={item.label} />
            ),
          )}
        </MenuGroup>
      ))}
    </>
  );
}
