"use client";

import React, { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Alert,
  Button,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  IconButton,
  Sheet,
  SheetContent,
  SheetTitle,
  Sidebar,
  SidebarItem,
  Spinner,
  TopNav,
  cn,
} from "@gerege-systems/ui";
import { api, APP_MENU_CHANGED_EVENT } from "@/shell/api";
import { loadMe, resetAccess, type Identity } from "@/shell/access";
import { isUnauthorized } from "@/shared/api/error";
import { httpUrl } from "@/shared/external-url";
import { forgetReturn, rememberReturn } from "@/shared/return-to";
import { useI18n } from "@/shared/i18n";
import { RouteSubTabs } from "@/shell/route-sub-tabs";
import { useBrand } from "@/shared/brand-context";
import EmbedSettings from "@/shell/embed-settings";
import { EdgeViews } from "@/features/line/edge-views";
import UserMenu, { initialsOf } from "@/shell/user-menu";
import NotificationBell from "@/shell/notification-bell";
import { signOut } from "@/shell/sign-out";
import { invokeShell, useShell, SHELL_EVENTS, SHELL_METHODS, type ShellNavigatePayload, type ShellSearchPayload } from "@/shell/shell";
import { currentDeviceLine, type DeviceLine } from "@/shell/device-line";
import { isEmbedHost } from "@/shared/miniapp-guest";
import { MenuIcon } from "@/shell/icons";
import { TenantSwitcher } from "@/shell/tenant-switcher";
import { WorkspacePhone } from "@/shell/workspace-phone";
import { usePhone } from "@/shared/hooks/use-phone";
import { AppRail, BOXED, ExternalAnchor, MenuGroup, ModuleStrip, NavLink, type Tile } from "@/shell/shell-parts";
import { isPublicPath } from "@/shell/public-routes";
import { isHome } from "@/shell/workspace-kind.mjs";
import { WorkShell } from "@/shell/work-shell";
import { BoardAccount, BoardShell } from "@/features/board/board-shell";
import { useDashboard } from "@/shared/dashboard-choice";
import { useGroupMode } from "@/shell/group-mode";
import { GroupModeSwitch } from "@/shell/group-mode-switch";
import { WorkAreaMark } from "@/shell/work-area-mark";
import { MenuFits } from "@/shell/menu-fits";
import { AppPanelHead, AppsTree } from "@/shell/apps-tree";
import { MiniPanel } from "@/shell/mini-panel";
import { ImpersonationBanner } from "@/shell/impersonation-banner";
import {
  House,
  LayoutGrid,
  Settings,
  Menu as HamburgerIcon,
  Building2,
  Search,
  Sparkles,
  Ellipsis,
  ShieldCheck,
  RefreshCw,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  ExternalLink,
  ArrowLeft,
  X,
  PanelLeft,
  Plus,
} from "lucide-react";

// app_order and app_chrome describe the app rather than the entry: where its
// tile sits in the rail, and whether it has a tile at all. Both come from the
// app's manifest — see backend/pkg/catalog.Manifest.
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
 * bar along the bottom of the screen. The console (src/features/console/Console)
 * draws the same arrangement from the same parts.
 */
/** Where a Classic dashboard opens for a person working in Custom; null elsewhere. */
export function boardFor(pathname: string, dashboard: string | undefined) {
  if (dashboard !== "custom" && dashboard !== "focus" && dashboard !== "board") return null;
  if (pathname === "/account/dashboard") return "/board";
  if (pathname === "/organisation/dashboard") return "/board/org";
  return null;
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const [menus, setMenus] = useState<MenuItem[]>([]),
    [user, setUser] = useState<Identity | null>(null),
    [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false),
    [mobileMoreOpen, setMobileMoreOpen] = useState(false),
    [panelOpen, setPanelOpen] = useState(true);
  const [query, setQuery] = useState("");
  // The bar's search, which ⌘K / Ctrl+K focuses.
  const searchInput = useRef<HTMLInputElement>(null);
  const searchListId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && searchInput.current) {
        e.preventDefault();
        searchInput.current.focus();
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

  useEffect(() => setPanelOpen(localStorage.getItem("gerege_sidebar_open") !== "false"), []);
  useEffect(() => setDeviceLine(currentDeviceLine()), []);
  // Inside another platform (embed.*) the page is that platform's webview: a
  // mini app, drawn as a phone app at every width (see the embed branch below).
  // Only the shells and the device line hand the chrome to the native side.
  const [embedded, setEmbedded] = useState(false);
  // The embed line's «Тохиргоо» tab; any navigation goes back to the page.
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => setSettingsOpen(false), [pathname]);
  // A tab opens at its top, as a phone app's does.
  useEffect(() => {
    document.getElementById("main")?.scrollTo(0, 0);
  }, [settingsOpen]);
  useEffect(() => setEmbedded(isEmbedHost(window.location.host)), []);
  // The rail's edge views (platform.edge_views) show the embed line as this
  // session sees it: the same shell, until «Хаах» or Esc.
  const [embedPreview, setEmbedPreview] = useState(false);
  useEffect(() => {
    if (!embedPreview) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEmbedPreview(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [embedPreview]);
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
  // Custom (the board, /board, features/board — a distribution's own design) — the person's choice in the account menu, else the
  // console's platform.dashboard: the Classic dashboards, where sign-in, the workspace switcher and
  // old links all arrive, open the board's side instead.
  const dashboard = useDashboard(user?.dashboard);
  useEffect(() => {
    const to = boardFor(pathname, dashboard);
    if (to) router.replace(to);
  }, [pathname, dashboard, router]);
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
    setMobileMoreOpen(false);
    setShellSearchOpen(false);
  }, [pathname]);
  // The installed apps' versions, for the work area's corner while one is open: an organisation's from the
  // store (an administrator's; anyone else sees the name).
  const [storeVersions, setStoreVersions] = useState<Record<string, string>>({});
  const appVersions = storeVersions;
  const homeKind = isHome({ kind: user?.workspace_kind });
  // The app rail, or every app in the panel's tree (AppsTree, where everybody starts): the group switch's first segment.
  const [railChoice, setRailChoice] = useState<boolean>();
  useEffect(() => setRailChoice({ true: true, false: false }[localStorage.getItem(RAIL_KEY) ?? ""]), []);
  const showRail = railChoice ?? false;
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
    // Platform's; its Inbox and Outbox screens are tabs of the platform's (features/home/inbox, outbox).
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
  // A home is named after the person, whose name the account menu already shows.
  const tenantLabel = isHome({ kind: user?.workspace_kind }) ? t("web.label.my_home") : user?.tenant_name || brand.name;
  // No fallback: an app that owns no part of this route is not this page's
  // app, whichever it is. The profiles used to stand in here, which made them
  // built-ins in all but name; the App Store is the one built-in now.
  // The person's own screens under /account (the App Store, eID…) are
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

  // From lg, the group switch's fourth segment (and the folded panel's foot): folds the panel to its icons and back.
  // The app rail, or every app in the panel's tree: the group switch's first segment without the rail, the rail's foot with it.
  const toggleRail = () => (localStorage.setItem(RAIL_KEY, String(!showRail)), setRailChoice(!showRail));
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
  // адил. Нүүр хуудас өөрөө eID нэвтрэлт болон толгойн "Нэвтрэх" холбоос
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
  // A phone's tab bar: home first, then the apps.
  const mobileTiles = [homeTile, ...appTiles];
  const hasMobileMore = mobileTiles.length > 5;
  const primaryMobileTabs = hasMobileMore ? mobileTiles.slice(0, 4) : mobileTiles;
  const remainingMobileTabs = hasMobileMore ? mobileTiles.slice(4) : [];

  if (isPublic)
    return (
      <>
        <ReturnBar />
        {children}
      </>
    );
  if (loading)
    return (
      <div
        className="flex min-h-dvh items-center justify-center gap-3 bg-background text-sm font-medium text-foreground-muted"
        role="status"
      >
        <Spinner decorative />
        {t("web.message.loading_platform")}
      </div>
    );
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
  // The panel's organisation card: its initials on the brand colour.
  const tenantTile = (
    <span
      aria-hidden
      className="initials grid size-9 shrink-0 place-items-center border-[#c9d6ff]! bg-surface! text-[13px] dark:border-line!"
    >
      {initialsOf(tenantLabel)}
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
  const panel = (onNavigate?: () => void, slot = "panel") => {
    const draw = (list: MenuItem[], all = false) => (
      <AppMenuGroups
        menus={list}
        pathname={pathname}
        closedGroups={all || menuFits[slot] ? [] : groups.closedGroups}
        onToggle={all || menuFits[slot] ? () => {} : groups.toggle}
        onNavigate={onNavigate}
      />
    );
    // Platform's panel, the same with the rail or without: its own rows, «Аппууд» (each app a row opening onto its
    // menu; with the rail they are its tiles instead, «Апп нэмэх» the last), then «Тохиргоо».
    const top = (m: MenuItem) => m.id === "platform_modules" || m.parent_id === "platform_modules";
    const others = apps.filter((app) => app.id !== PLATFORM_APP && app.id !== STORE_APP);
    const items = others.map((app) => ({ id: app.id, name: app.name, icon: <MenuIcon name={app.icon} /> }));
    const drilled = !showRail && others.find((app) => app.id === drill);
    return (
      (selected || !showRail) && (
        <MenuFits onChange={(fits) => setMenuFits((all) => (all[slot] === fits ? all : { ...all, [slot]: fits }))}>
          {showRail && selected?.id !== PLATFORM_APP ? (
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
            if (e.key === "Escape") setQuery("");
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
  // The embed line is a mini app inside Telegram or another Nexus: one phone
  // screen at every width — a bar, the page, the apps as a tab bar, the menu in
  // a drawer. On a wide host (web.telegram.org) it stands as a phone-wide column
  // in the middle rather than turning into the desktop console.
  if (embedded || embedPreview) {
    // The «Тохиргоо» tab replaces the web's left menu and account dropdown.
    // Three app tabs and «more» when there are more than four.
    const embedTabs = mobileTiles.length > 4 ? mobileTiles.slice(0, 3) : mobileTiles;
    const embedMore = mobileTiles.length > 4 ? mobileTiles.slice(3) : [];
    const closeSettings = () => setSettingsOpen(false);
    // The current app's screens as a phone's grouped lists: one section a
    // group, a row a screen. The dashboard's own tabs are the home's
    // segmented control, so they are not repeated here.
    // Screens the embed line already is: the home (the Home tab) and the
    // web's settings pages (this Settings tab).
    const ownedHere = (path?: string | null) =>
      !!path && (path === homeHref || path === "/account/dashboard" || path === "/account/settings" || path.startsWith("/settings/"));
    const embedMenu = selected
      ? menuTree(
          selected.menus.filter((item) => !ownedHere(item.path)),
          pathname,
        ).groups.map(({ root, items }) => {
          const here = currentPath(
            pathname,
            selected.menus.map((item) => item.path || ""),
          );
          return (
            <section key={root.id}>
              <h2 className="mb-2 px-1 text-[13px] font-semibold text-subtle">{root.label}</h2>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
                {items.map((item) => {
                  const on = !!item.path && item.path === here;
                  const cls = cn(
                    "flex min-h-12 items-center gap-3 px-4 py-2.5 text-[15px] outline-none focus-visible:bg-background-muted",
                    on ? "font-semibold text-accent" : "text-foreground",
                  );
                  const body = (
                    <>
                      <span aria-hidden className={cn("shrink-0 [&_svg]:size-5", on ? "text-accent" : "text-subtle")}>
                        <MenuIcon name={item.icon} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.path ? (
                        <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
                      ) : (
                        <ExternalLink className="size-4 shrink-0 text-subtle" aria-hidden />
                      )}
                    </>
                  );
                  return (
                    <li key={item.id}>
                      {item.path ? (
                        <Link href={item.path} onClick={closeSettings} aria-current={on ? "page" : undefined} className={cls}>
                          {body}
                        </Link>
                      ) : (
                        <ExternalAnchor href={httpUrl(item.external_url)!} className={cls}>
                          {body}
                        </ExternalAnchor>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })
      : null;
    return (
      <div className="h-dvh bg-background-muted">
        <div className="relative mx-auto flex h-dvh w-full max-w-[480px] flex-col overflow-hidden bg-background text-foreground sm:border-x sm:border-line">
          {skipLink}
          <ImpersonationBanner active={!!user?.impersonated} />
          <PlatformNotices notices={user?.notices} />
          {/* A phone app's bar: the person (the way into Settings) and the bell. */}
          <header className="flex h-16 shrink-0 items-center gap-3 border-b border-line bg-card/95 px-4 backdrop-blur">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="flex min-w-0 flex-1 items-center gap-3 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
            >
              <span
                aria-hidden
                className="grid size-11 shrink-0 place-items-center rounded-full bg-accent-soft text-sm font-extrabold text-accent"
              >
                {initialsOf(user?.name || user?.email || "G")}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs text-subtle">{t("home.m.hello")}</span>
                <b className="block truncate text-[17px] leading-tight text-foreground">{user?.name || user?.email}</b>
              </span>
            </button>
            <span className="flex shrink-0 justify-end [&_button]:border-0 [&_button]:bg-transparent">
              <NotificationBell variant="v2" appName={(id) => apps.find((app) => app.id === id)?.name} />
            </span>
          </header>
          <main
            id="main"
            data-work-area
            tabIndex={-1}
            className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 pb-[calc(4rem+env(safe-area-inset-bottom)+1.5rem)]"
          >
            {/* The page stays mounted under the settings: back to it, it is where it was. */}
            <div hidden={settingsOpen}>{children}</div>
            {settingsOpen && (
              <EmbedSettings
                onLogout={logout}
                onNavigate={closeSettings}
                menu={embedMenu}
                listed={(selected?.menus || []).flatMap((item) => [item.path || "", item.label]).filter(Boolean)}
                workspace={
                  <TenantSwitcher variant="panel" sub={role} current={user?.tenant_id} currentName={tenantLabel}>
                    {tenantTile}
                  </TenantSwitcher>
                }
              />
            )}
          </main>
          <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
            <SheetContent
              side="bottom"
              aria-describedby={undefined}
              className="mx-auto max-h-[70dvh] max-w-[480px] overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom)+1rem)]"
            >
              <SheetTitle className="text-base">{t("web.view.more_apps")}</SheetTitle>
              <div className="grid grid-cols-2 gap-2" onClickCapture={closeSettings}>
                {embedMore.map((tab) => (
                  <MobileMoreApp key={tab.id} {...tab} />
                ))}
              </div>
            </SheetContent>
          </Sheet>
          <nav
            aria-label={t("web.label.apps")}
            className="fixed inset-x-0 bottom-0 z-sticky mx-auto flex h-[calc(4rem+env(safe-area-inset-bottom))] max-w-[480px] tone-amber border-t border-[var(--tone-line)] bg-[var(--tone-soft)] pb-[env(safe-area-inset-bottom)] sm:border-x sm:border-line"
          >
            <span className="contents" onClickCapture={closeSettings}>
              {embedTabs.map((tab) => (
                <MobileAppTab key={tab.id} {...tab} active={tab.active && !settingsOpen} />
              ))}
            </span>
            {embedMore.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileMoreOpen((v) => !v)}
                aria-expanded={mobileMoreOpen}
                className={mobileTabClass(!settingsOpen && (embedMore.some((tab) => tab.active) || mobileMoreOpen))}
              >
                <Ellipsis aria-hidden />
                <small>{t("web.action.more")}</small>
              </button>
            )}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-pressed={settingsOpen}
              className={mobileTabClass(settingsOpen)}
            >
              <Settings aria-hidden />
              <small>{t("web.menu.settings")}</small>
            </button>
          </nav>
        </div>
        {embedPreview && (
          <button
            type="button"
            onClick={() => setEmbedPreview(false)}
            title="Esc"
            className="fixed right-4 top-4 z-popover flex h-8 items-center gap-1.5 rounded-full bg-black/70 px-3 text-xs font-semibold text-white shadow-lg hover:bg-black/85"
          >
            <X className="size-4" aria-hidden />
            {t("line.edge.close")}
          </button>
        )}
      </div>
    );
  }

  // «2 самбар» (/board, src/features/board): a distribution's dashboard, its frame its own.
  if (/^\/board(\/|$)/.test(pathname))
    return (
      <BoardAccount user={user} onLogout={logout}>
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
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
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
          <main id="main" data-work-area tabIndex={-1} className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-5 py-4">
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

  // Custom: every screen in the board's frame, the account menu in its bar.
  if (dashboard === "custom")
    return (
      <BoardAccount user={user} onLogout={logout}>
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
          home={homeKind ? "/account/dashboard" : "/organisation/dashboard"}
          admin={!!user?.is_admin}
          person={homeKind}
          tenant={{ id: user?.tenant_id, name: tenantLabel }}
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
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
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
            edge={<IconButton size="sm" aria-label={t("web.action.toggle_rail")} aria-pressed icon={<LayoutGrid />} onClick={toggleRail} />}
            brand={
              <TenantSwitcher variant="mark" current={user?.tenant_id} currentName={tenantLabel}>
                <span className="relative">
                  <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-[12px]" />
                  <ChevronsUpDown
                    aria-hidden
                    className="absolute -right-1.5 -bottom-1.5 size-[22px] rounded-full border border-line-strong bg-surface p-[3px] text-foreground shadow-sm"
                  />
                </span>
              </TenantSwitcher>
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
            // With the rail the organisation switches from the rail's mark: the card only says where you are.
            <TenantSwitcher variant="panel" sub={role} still={showRail} current={user?.tenant_id} currentName={tenantLabel}>
              {tenantTile}
            </TenantSwitcher>
          }
          // Always a foot, so its hairline stays level with the rail's.
          footer={<div className="h-9">{groupSwitch("panel", foldButton, showRail ? undefined : railButton)}</div>}
          className={cn(
            "h-auto bg-background md:hidden [&>button:last-child]:hidden [&>div:first-child]:h-[68px] [&>div:first-child]:border-line [&>div:first-child]:px-3",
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
              <TenantSwitcher variant="mark" current={user?.tenant_id} currentName={tenantLabel}>
                <span aria-hidden className="initials grid size-10 place-items-center text-xs">
                  {initialsOf(tenantLabel)}
                </span>
              </TenantSwitcher>
            }
          />
        )}
        <div className="relative flex min-w-0 flex-1 flex-col">
          <TopNav
            className="h-[68px] shrink-0 gap-5 border-line bg-card px-6 max-sm:px-4 lg:grid-cols-[minmax(0,1fr)_280px_minmax(0,1fr)]"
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
                {/* Below lg the panel — and the organisation in its header — is off
            screen, so the switcher stands in the bar. */}
                <span className="lg:hidden">
                  <TenantSwitcher current={user?.tenant_id} currentName={tenantLabel}>
                    {tenantMark}
                  </TenantSwitcher>
                </span>
                {/* Which app the panel shows: the trail the dual shell's bar carries.
            Named here once — the panel below it lists only the screens. */}
                <nav aria-label={t("web.label.breadcrumb")} className="ms-1 hidden min-w-0 items-center gap-2 text-sm sm:flex">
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
                {searchBox("w-60 me-1")}
                {/* Профайл нь аватарын цэсэн дотор. Толгой хэсэгт тусдаа товч байсныг
            авав: нэвтэрсний дараа хүн профайл дээрээ бууж ирдэг болсон тул тэр
            нь өөрөө хаана байгааг заасан хэрэг — хажууд нь бас байнга шахагдаж
            зогсох товч илүү. */}
                {/* The console's platform.edge_views: the device lines, beside the bell — in a development build only. */}
                {process.env.NODE_ENV === "development" && user?.edge_views && <EdgeViews onEmbed={() => setEmbedPreview(true)} />}
                {/* «Work», the assistant's dashboard of its own (/work, src/features/work): beside the bell, as the bell is drawn. */}
                <Link
                  href="/work"
                  aria-label={t("home.work.brand")}
                  title={t("home.work.brand")}
                  className="grid size-[42px] place-items-center rounded-xl border border-line bg-surface text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]"
                >
                  <Sparkles aria-hidden />
                </Link>
                <NotificationBell appName={(id) => apps.find((app) => app.id === id)?.name} />
                <span aria-hidden className="mx-1.5 hidden h-7 w-px bg-line sm:block" />
                <UserMenu user={user} onLogout={logout} />
              </>
            }
          />

          {/* `relative`, so an sr-only label deep in a long page resolves against
          this pane and not the document. Below lg the 4rem tab bar is fixed
          over the page, and the padding keeps the last row above it. */}
          <main
            id="main"
            data-work-area
            tabIndex={-1}
            className="relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-lg:pb-[calc(4rem+env(safe-area-inset-bottom)+1.5rem)]"
          >
            {children}
          </main>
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

      {/* The apps as a tab bar, at most four and a "more" that opens the rest. */}
      <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
        <SheetContent
          side="bottom"
          aria-describedby={undefined}
          className="max-h-[70dvh] overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom)+1rem)]"
        >
          <SheetTitle className="text-base">{t("web.view.more_apps")}</SheetTitle>
          <div className="grid grid-cols-2 gap-2">
            {remainingMobileTabs.map((tab) => (
              <MobileMoreApp key={tab.id} {...tab} />
            ))}
          </div>
        </SheetContent>
      </Sheet>
      <nav
        aria-label={t("web.label.apps")}
        className="fixed inset-x-0 bottom-0 z-sticky flex h-[calc(4rem+env(safe-area-inset-bottom))] tone-amber border-t border-[var(--tone-line)] bg-[var(--tone-soft)] pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {primaryMobileTabs.map((tab) => (
          <MobileAppTab key={tab.id} {...tab} />
        ))}
        {hasMobileMore && (
          <button
            type="button"
            onClick={() => setMobileMoreOpen((v) => !v)}
            aria-expanded={mobileMoreOpen}
            className={mobileTabClass(remainingMobileTabs.some((tab) => tab.active) || mobileMoreOpen)}
          >
            <Ellipsis aria-hidden />
            <small>{t("web.action.more")}</small>
          </button>
        )}
      </nav>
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
// Arrived from another platform's external-app link: a button nobody can miss
// that leads back there. It names the host it goes to, because the address it
// came from is the one part of this a crafted link could choose. It floats at
// the toast layer rather than sitting in the flow: the public landing's header
// is fixed over the top of the page and drew over a bar there, washing it out.
// Above the mobile tab bar below lg.
function ReturnBar() {
  const { t } = useI18n();
  const [back, setBack] = useState<string>();
  useEffect(() => {
    setBack(rememberReturn(window.location, safeSession()));
  }, []);
  if (!back) return null;
  const host = new URL(back).host;
  return (
    <div
      role="navigation"
      aria-label={t("web.action.return_to", { host })}
      className="fixed inset-x-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-toast mx-auto flex max-w-md items-center gap-1 rounded-xl bg-accent p-1.5 text-on-accent shadow-2xl ring-1 ring-black/10 lg:bottom-6"
    >
      <a
        href={back}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md px-2 text-base font-semibold hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current"
      >
        <ArrowLeft className="size-6 shrink-0" aria-hidden />
        <span className="truncate">{t("web.action.return_to", { host })}</span>
      </a>
      <button
        type="button"
        onClick={() => {
          forgetReturn(safeSession());
          setBack(undefined);
        }}
        aria-label={t("base.action.close")}
        className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-current"
      >
        <X className="size-5" aria-hidden />
      </button>
    </div>
  );
}
function safeSession() {
  try {
    return window.sessionStorage;
  } catch {
    return undefined;
  }
}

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

function mobileTabClass(active: boolean) {
  return cn(
    "flex min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-xs outline-none [&_svg]:size-5 [&>:first-child]:box-content [&>:first-child]:rounded-full [&>:first-child]:px-[18px] [&>:first-child]:py-[5px] [&_small]:max-w-full [&_small]:truncate [&_small]:text-[11px]",
    "transition-colors duration-[var(--duration-fast)] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
    active ? "font-bold text-accent [&>:first-child]:bg-accent-soft" : "font-semibold text-foreground-subtle hover:text-foreground",
  );
}
function MobileAppTab({ href, external, active, label, icon }: Tile) {
  const className = mobileTabClass(active);
  if (external)
    return (
      <ExternalAnchor href={href} className={className}>
        {icon}
        <small>{label}</small>
      </ExternalAnchor>
    );
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>
      {icon}
      <small>{label}</small>
    </Link>
  );
}
function MobileMoreApp({ href, external, active, label, icon }: Tile) {
  const className = cn(
    "flex min-w-0 items-center gap-2 rounded-md border px-3 py-2.5 text-sm outline-none [&_svg]:size-5",
    "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
    active ? "border-accent bg-accent-soft text-accent" : "border-border text-foreground hover:bg-background-muted",
  );
  const body = (
    <>
      <span className={cn("shrink-0", !active && "text-foreground-muted")}>{icon}</span>
      <strong className="truncate font-medium">{label}</strong>
    </>
  );
  if (external)
    return (
      <ExternalAnchor href={href} className={className}>
        {body}
      </ExternalAnchor>
    );
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={className}>
      {body}
    </Link>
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
}: {
  menus: MenuItem[];
  pathname: string;
  closedGroups: string[];
  onToggle: (id: string) => void;
  onNavigate?: () => void;
}) {
  const { here, groups } = menuTree(menus, pathname);
  return (
    <>
      {groups.map(({ root, items }) => (
        <MenuGroup key={root.id} id={root.id} title={root.label} closed={closedGroups.includes(root.id)} onToggle={onToggle}>
          {items.map((item) =>
            item.path ? (
              <React.Fragment key={item.id}>
                <NavLink
                  href={item.path}
                  active={item.path === here}
                  icon={<MenuIcon name={item.icon} />}
                  label={item.label}
                  onNavigate={onNavigate}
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

/**
 * What the platform is telling everybody: a maintenance window, or an
 * announcement an operator broadcast from the console.
 *
 * Above the chrome and not dismissible, like the impersonation banner beside
 * it, because both answer a question somebody is about to ask support: "why
 * can I not save this" and "what is happening tonight". A notice that can be
 * closed is a notice the next person does not see.
 */
function PlatformNotices({ notices }: { notices?: Array<{ kind: string; title: string; body: string }> }) {
  if (!notices?.length) return null;
  return (
    <>
      {notices.map((notice, index) => (
        <Alert
          key={index}
          live
          icon={false}
          variant={notice.kind === "warning" ? "warning" : notice.kind === "maintenance" ? "default" : "info"}
          className={cn(
            "shrink-0 rounded-none border-x-0 border-t-0 px-4 py-2",
            notice.kind === "maintenance" && "border-transparent bg-foreground text-background",
          )}
        >
          <strong className="font-medium">{notice.title}</strong>
          {notice.body && <span className="ms-2 opacity-90">{notice.body}</span>}
        </Alert>
      ))}
    </>
  );
}
