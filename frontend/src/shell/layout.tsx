"use client";

import React, { Suspense, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Alert,
  Button,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  IconButton,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Sheet,
  SheetContent,
  SheetTitle,
  Sidebar,
  SidebarItem,
  Spinner,
  Tooltip,
  TopNav,
  cn,
} from "@gerege-systems/ui";
import { api, APP_MENU_CHANGED_EVENT, type PersonApp } from "@/shell/api";
import { PERSON_SCREENS, withScreens } from "@/shared/person-screens";
import { AskToJoinDialog, FoundOrganisationDialog } from "@/features/profile/organisations-section";
import { loadMe, resetAccess, type Identity } from "@/shell/access";
import { isUnauthorized } from "@/shared/api/error";
import { httpUrl } from "@/shared/external-url";
import { forgetReturn, rememberReturn } from "@/shared/return-to";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { RouteSubTabs } from "@/shell/route-sub-tabs";
import { toneFor } from "@/shared/tones";
import { useBrand } from "@/shared/brand-context";
import { useDashboardDesign } from "@/shell/theme";
import EmbedSettings from "@/shell/embed-settings";
import { EdgeViews } from "@/features/line/edge-views";
import UserMenu, { initialsOf } from "@/shell/user-menu";
import NotificationBell from "@/shell/notification-bell";
import { useTenants } from "@/shell/tenant-choices";
import { signOut } from "@/shell/sign-out";
import { invokeShell, useShell, SHELL_EVENTS, SHELL_METHODS, type ShellNavigatePayload, type ShellSearchPayload } from "@/shell/shell";
import { currentDeviceLine, type DeviceLine } from "@/shell/device-line";
import { isEmbedHost } from "@/shared/miniapp-guest";
import { MenuIcon } from "@/shell/icons";
import { TenantSwitcher } from "@/shell/tenant-switcher";
import { useSystemHealth } from "@/shell/system-status";
import { WorkspacePhone } from "@/shell/workspace-phone";
import { usePhone } from "@/shared/hooks/use-phone";
import { AppRail, BOXED, ExternalAnchor, MenuGroup, ModuleStrip, NavLink, type Tile } from "@/shell/shell-parts";
import { isPublicPath } from "@/shell/public-routes";
import { isHome } from "@/shell/workspace-kind.mjs";
import { WorkShell } from "@/shell/work-shell";
import { useGroupMode } from "@/shell/group-mode";
import { GroupModeSwitch } from "@/shell/group-mode-switch";
import { WorkAreaMark } from "@/shell/work-area-mark";
import { MenuFits } from "@/shell/menu-fits";
import {
  Check,
  House,
  LayoutGrid,
  Palette,
  Settings,
  UserRound,
  Menu as HamburgerIcon,
  Building2,
  Search,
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
  SquarePen,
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
  // Platform's «Тохиргоо» (backend workspace/menu SettingsGroupID) and the places an app's entry may go to.
  SETTINGS_GROUP = "settings_modules",
  PLACES = ["inbox", "outbox", "settings", "services"];
// Platform's pages every app's panel carries too (backend workspace/menu ServicesItemID, RequestsItemID).
const SHARED_PAGES = ["/account/services", "/account/requests"];
const GROUPS_KEY = "gerege_sidebar_groups";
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
export default function Layout({ children }: { children: React.ReactNode }) {
  const [menus, setMenus] = useState<MenuItem[]>([]),
    [user, setUser] = useState<Identity | null>(null),
    [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false),
    [mobileMoreOpen, setMobileMoreOpen] = useState(false),
    [panelOpen, setPanelOpen] = useState(true);
  const [query, setQuery] = useState("");
  // The v2 shell: its workspace picker, the apps opened out in the sidebar,
  // and the bar's search, which ⌘K / Ctrl+K focuses.
  const [wsOpen, setWsOpen] = useState(false);
  const [openApps, setOpenApps] = useState<string[]>([]);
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
    design = useDashboardDesign(),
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
    setWsOpen(false);
  }, [pathname]);
  // A home's own apps are in no menu (the home
  // menu leaves out an app with a back office), so the v2 sidebar asks for
  // them, and again after an install from the store.
  const [personApps, setPersonApps] = useState<PersonApp[]>([]);
  // The installed apps' versions, for the sidebar's foot while one is open: a home's from its
  // person apps, an organisation's from the store (an administrator's; anyone else sees the name).
  const [storeVersions, setStoreVersions] = useState<Record<string, string>>({});
  const appVersions = useMemo(
    () => ({ ...storeVersions, ...Object.fromEntries(personApps.map((app) => [app.id, app.installed_version ?? ""])) }),
    [storeVersions, personApps],
  );
  const homeKind = isHome({ kind: user?.workspace_kind });
  useEffect(() => {
    if (design !== "v2" || !homeKind) return;
    const read = () =>
      void api
        .listPersonApps()
        .then((list) => setPersonApps(Array.isArray(list) ? list : []))
        .catch(() => {});
    read();
    window.addEventListener(APP_MENU_CHANGED_EVENT, read);
    return () => window.removeEventListener(APP_MENU_CHANGED_EVENT, read);
  }, [design, homeKind]);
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
    // An app's settings rows (place "settings") are rows of Platform's «Тохиргоо», before the App
    // Store; its Inbox and Outbox screens are tabs of the platform's (features/home/inbox, outbox).
    const settingsRows: MenuItem[] = orgProfile
      ? menus
          .filter((m) => m.place === "settings" && m.app_id !== PLATFORM_APP)
          .map((m) => ({ ...m, app_id: PLATFORM_APP, parent_id: SETTINGS_GROUP, order: 25 + m.order / 1000 }))
      : [];
    const own = menus.filter((m) => !(PLACES.includes(m.place ?? "") && (orgProfile || m.place !== "settings")));
    [...own.filter((m) => m.app_id && !(orgProfile && m.app_chrome)), ...folded, ...settingsRows].forEach((m) =>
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
  // Every app opens on «Үйл ажиллагаа», and it and «Үйлчилгээ» keep the app on screen.
  const onShared = SHARED_PAGES.some((path) => isUnder(pathname, path));
  const [lastApp, setLastApp] = useState<string>();
  useEffect(() => {
    if (!onShared) setLastApp(pageApp && pageApp.id !== PLATFORM_APP ? pageApp.id : undefined);
  }, [onShared, pageApp]);
  const selected = (onShared && lastApp && apps.find((app) => app.id === lastApp)) || pageApp;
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
        href: app.externalUrl || app.id === PLATFORM_APP ? app.path : "/account/requests",
        onClick: () => setLastApp(app.id === PLATFORM_APP ? undefined : app.id),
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
  // The App Store is the «Тохиргоо» group's last row, /apps in an organisation and
  // /account/apps in a home (backend workspace/menu); the shell draws no row of its own.
  const homeHref = platform?.path || "/";
  const homeLabel = platform?.menus.find((m) => m.path === platform.path)?.label || t("web.label.home");
  const appTiles = tiles.filter((tile) => tile.id !== PLATFORM_APP);
  const homeTile: Tile = {
    id: PLATFORM_APP,
    href: homeHref,
    external: false,
    active: selected?.id === PLATFORM_APP,
    label: t("web.label.home"),
    icon: <House />,
    onClick: () => setLastApp(undefined),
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
  const panelMenus = useMemo(() => {
    if (!selected) return [];
    // An app's own panel ends with its settings (place "settings"), the platform's «Тохиргоо» rows elsewhere.
    if (selected.id !== PLATFORM_APP) {
      // «Үйл ажиллагаа» 1st, «Үйлчилгээ» 2nd (SHARED_PAGES backwards), then the app's own Inbox and Outbox
      // screens (place "inbox", "outbox"), all in the app's first group; its other menus from the 3rd on.
      const lead = selected.menus.filter((m) => !m.parent_id).sort((a, b) => a.order - b.order)[0];
      const lift = (m: MenuItem) =>
        (m.app_id === PLATFORM_APP && SHARED_PAGES.includes(m.path ?? "")) ||
        (m.app_id === selected.id && m.path && /^(in|out)box$/.test(m.place ?? ""));
      const order = (m: MenuItem) => -10 - SHARED_PAGES.indexOf(m.path ?? "");
      const shared = lead ? menus.filter(lift).map((m) => ({ ...m, app_id: selected.id, parent_id: lead.id, order: order(m) })) : [];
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
    }
    const others = apps.filter((app) => app.id !== PLATFORM_APP && app.id !== STORE_APP);
    const first = Math.min(...selected.menus.filter((m) => !m.parent_id).map((m) => m.order));
    const between = others.flatMap((app, i) =>
      app.menus.map((m) => (m.parent_id ? m : { ...m, order: first + (i + 1 + m.order / 1e6) / (others.length + 1) })),
    );
    return [...selected.menus, ...between];
  }, [apps, menus, selected, t]);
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
  const brandMark = <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-[12px]" />;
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
    ? [t(user.is_admin ? "web.role.admin" : "web.role.member"), memberCount !== null && t("web.label.members_n", { n: memberCount })]
        .filter(Boolean)
        .join(" · ")
    : "";
  // Where you are: the platform, the app, the screen — each once (here, current: above).
  const crumbs = [inApp ? selected!.name : undefined, panelMenus.find((m) => m.id === current?.parent_id)?.label, current?.label].filter(
    (c, i, all): c is string => !!c && all.indexOf(c) === i,
  );
  const panelHeader = (
    <PanelHeader
      title={brandTitle}
      icon={selected ? <MenuIcon name={selected.icon} /> : <LayoutGrid />}
      allOpen={!groups.expandsAll}
      onToggleAll={visibleGroups.length > 1 ? groups.toggleAll : undefined}
    />
  );
  const panel = (onNavigate?: () => void, slot = "panel") =>
    selected && (
      <MenuFits onChange={(fits) => setMenuFits((all) => (all[slot] === fits ? all : { ...all, [slot]: fits }))}>
        <AppMenuGroups
          menus={panelMenus}
          pathname={pathname}
          closedGroups={menuFits[slot] ? [] : groups.closedGroups}
          onToggle={menuFits[slot] ? () => {} : groups.toggle}
          onNavigate={onNavigate}
        />
      </MenuFits>
    );
  // How the groups open: in the panel's foot, the row the version took before it moved to the
  // work area's corner (WorkAreaMark). Nothing to choose with one group.
  const groupSwitch = (slot = "panel") =>
    visibleGroups.length > 1 && <GroupModeSwitch mode={groups.mode} onChange={groups.setMode} fits={menuFits[slot]} />;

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

  // The 2026-10 «багангүй» design (src/shell/theme `dashboard: "v2"`, chosen in the
  // account menu): one sidebar and no rail. At its head the workspace and the
  // picker that changes it; then the workspace's own screens, its apps — each
  // opening out in place into its own menu — the store, the workspace's
  // settings, and at its foot the person and their menu. The bar carries the
  // trail, the search (⌘K) and the bell. Same data and links as the classic
  // shell above; only the arrangement differs.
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
          bell={<NotificationBell variant="v2" appName={(id) => apps.find((app) => app.id === id)?.name} />}
          onLogout={() => void logout()}
          banners={banners}
        >
          {children}
        </WorkspacePhone>
      </Suspense>
    );

  if (design === "v2") {
    const dashboard = platform?.menus.find((m) => m.path === homeHref);
    const tabs = SUB_TABS[homeHref] || [];
    const profileTab = tabs.find((tab) => tab.id === "profile");
    // Platform's other screens are the workspace's settings: an
    // organisation's access and integrations, a person's profile and look.
    const settings = (platform?.menus || [])
      .filter((m) => m.parent_id && m.path !== homeHref && (m.path || httpUrl(m.external_url)))
      .sort((a, b) => a.order - b.order);
    const settingsHere = currentPath(
      pathname,
      ownerApp && ownerApp !== PLATFORM_APP ? [] : settings.map((m) => m.path || ""), // none on an app's page: the store row is /apps
    );
    const appNavs = apps.filter((app) => app.id !== PLATFORM_APP && app.id !== STORE_APP);
    const homeApps = homeKind ? withScreens(personApps) : [];
    const row = (active: boolean) =>
      cn(
        "flex h-10 w-full items-center gap-2.5 rounded-[12px] px-2.5 text-start text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-accent-soft text-accent-subtle-foreground" : "text-muted hover:bg-background-muted hover:text-foreground",
      );
    const glyph = (icon: React.ReactNode, tone?: string, dashed?: boolean) => (
      <span
        aria-hidden
        className={cn(
          "grid size-7 shrink-0 place-items-center rounded-[8px] [&_svg]:size-4",
          tone ? `tone-tile tone-${tone}` : "text-subtle",
          dashed && "border-[1.5px] border-dashed border-line-strong",
        )}
      >
        {icon}
      </span>
    );
    const label = "org-faint px-2.5 pt-3 pb-1.5 text-[11px] font-extrabold tracking-[0.08em] uppercase";
    const toggleApp = (id: string) => setOpenApps((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
    const sidebar = (onNavigate?: () => void) => (
      <div className="flex min-h-full flex-col gap-2.5 px-3">
        {/* Level with the bar: the same 72px, the same hairline. */}
        <div className="-mx-3 flex h-[72px] shrink-0 items-center border-b border-line px-3">
          <WorkspacePicker
            open={wsOpen}
            onOpenChange={setWsOpen}
            current={user?.tenant_id}
            name={tenantLabel}
            sub={
              homeKind
                ? user?.name || user?.email || ""
                : [t("web.menu.organisation"), t(user?.is_admin ? "web.role.admin" : "web.role.member")].join(" · ")
            }
            home={homeKind}
          />
        </div>
        <nav aria-label={t("web.label.app_menu")} className="flex flex-1 flex-col gap-0.5">
          {dashboard?.path && (
            <TabRow
              path={dashboard.path}
              tab={tabs[0]?.id || "overview"}
              label={dashboard.label}
              icon={glyph(<MenuIcon name={dashboard.icon} />)}
              row={row}
              onNavigate={onNavigate}
            />
          )}
          {tabs.some((tab) => tab.id === "activity") && (
            <TabRow
              path={homeHref}
              tab="activity"
              label={t("home.tab.activity")}
              icon={glyph(<MenuIcon name="activity" />)}
              row={row}
              onNavigate={onNavigate}
            />
          )}

          {(appNavs.length > 0 || homeApps.length > 0) && <h3 className={label}>{t(homeKind ? "web.label.my_apps" : "web.label.apps")}</h3>}
          {appNavs.map((app) => {
            const open = selected?.id === app.id || openApps.includes(app.id);
            if (app.externalUrl)
              return (
                <ExternalAnchor key={app.id} href={app.externalUrl} className={row(false)}>
                  {glyph(<MenuIcon name={app.icon} />, toneFor(app.id))}
                  <span className="min-w-0 flex-1 truncate">{app.name}</span>
                  <ExternalLink className="size-3.5 opacity-60" aria-hidden />
                </ExternalAnchor>
              );
            const { here, groups } = menuTree(app.menus, pathname);
            return (
              <div key={app.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => {
                    if (selected?.id !== app.id) {
                      router.push(app.path);
                      setOpenApps((list) => (list.includes(app.id) ? list : [...list, app.id]));
                    } else toggleApp(app.id);
                  }}
                  className={cn(row(false), open && "bg-background-subtle font-bold text-foreground")}
                >
                  {glyph(<MenuIcon name={app.icon} />, toneFor(app.id))}
                  <span className="min-w-0 flex-1 truncate">{app.name}</span>
                  <ChevronRight
                    className={cn("size-4 shrink-0 text-foreground-subtle transition-transform", open && "rotate-90")}
                    aria-hidden
                  />
                </button>
                {open && (
                  <div className="mt-0.5 mb-2 ms-[23px] flex flex-col gap-px border-s border-line ps-2.5">
                    {groups.map(({ root, items }, index) => (
                      <React.Fragment key={root.id}>
                        {index > 0 && (
                          <span className="org-faint px-2.5 pt-2 pb-0.5 text-[10px] font-extrabold tracking-[0.08em] uppercase">
                            {root.label}
                          </span>
                        )}
                        {items.map((item) =>
                          item.path ? (
                            <Link
                              key={item.id}
                              href={item.path}
                              onClick={onNavigate}
                              aria-current={item.path === here ? "page" : undefined}
                              className={cn(row(item.path === here), "h-[34px] text-[13px]")}
                            >
                              {item.label}
                            </Link>
                          ) : (
                            <ExternalAnchor
                              key={item.id}
                              href={httpUrl(item.external_url)!}
                              className={cn(row(false), "h-[34px] text-[13px]")}
                            >
                              {item.label}
                              <ExternalLink className="ms-auto size-3.5 opacity-60" aria-hidden />
                            </ExternalAnchor>
                          ),
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {homeApps.map((app) => {
            const href = PERSON_SCREENS[app.slug],
              on = isUnder(pathname, href);
            return (
              <Link key={app.id} href={href} onClick={onNavigate} aria-current={on ? "page" : undefined} className={row(on)}>
                {glyph(<MenuIcon name="layout-grid" />, toneFor(app.slug))}
                <span className="min-w-0 flex-1 truncate">{app.translations?.[locale]?.name || app.name}</span>
              </Link>
            );
          })}

          {(profileTab || settings.length > 0) && (
            <h3 className={label}>{t(homeKind ? "web.label.my_settings" : "web.label.org_settings")}</h3>
          )}
          {profileTab && (
            <TabRow
              path={homeHref}
              tab="profile"
              label={t("web.label.org_profile")}
              icon={glyph(<Building2 />)}
              row={row}
              onNavigate={onNavigate}
            />
          )}
          {settings.map((item) =>
            item.path ? (
              <React.Fragment key={item.id}>
                <Link
                  href={item.path}
                  onClick={onNavigate}
                  aria-current={item.path === settingsHere ? "page" : undefined}
                  className={row(item.path === settingsHere)}
                >
                  {glyph(<MenuIcon name={item.icon} />)}
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                </Link>
                <RouteSubTabs path={item.path} here={settingsHere} onNavigate={onNavigate} inList={false} />
              </React.Fragment>
            ) : (
              <ExternalAnchor key={item.id} href={httpUrl(item.external_url)!} className={row(false)}>
                {glyph(<MenuIcon name={item.icon} />)}
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
              </ExternalAnchor>
            ),
          )}
        </nav>
        <SystemFooter name={inApp ? selected!.name : brand.name} version={inApp ? (appVersions[selected!.id] ?? "") : undefined} />
      </div>
    );
    const page =
      [inApp ? selected!.name : undefined, current?.label].filter((c, i, all): c is string => !!c && all.indexOf(c) === i).join(" / ") ||
      homeLabel;
    return (
      <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
        {banners}
        <div className="flex min-h-0 flex-1">
          <aside
            aria-label={t("web.label.app_menu")}
            className="hidden w-[272px] shrink-0 overflow-y-auto border-r border-line bg-card lg:block"
          >
            {sidebar()}
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-[72px] shrink-0 items-center gap-3 border-b border-line bg-card px-8 max-lg:px-4">
              <IconButton
                ref={drawerTrigger}
                aria-label={t("web.action.toggle_menu")}
                aria-expanded={mobileOpen}
                icon={<HamburgerIcon />}
                className={cn(BOXED, "lg:hidden")}
                onClick={() => setMobileOpen(true)}
              />
              <nav aria-label={t("web.label.breadcrumb")} className="flex min-w-0 items-center gap-2 text-sm font-semibold text-subtle">
                <span className="truncate max-sm:hidden">{tenantLabel}</span>
                <span aria-hidden className="max-sm:hidden">
                  /
                </span>
                <b className="truncate text-foreground" aria-current="page">
                  {page}
                </b>
              </nav>
              {searchBox("ms-auto w-full max-w-[420px]")}
              <div className="flex shrink-0 items-center gap-2.5 max-md:ms-auto">
                <NotificationBell variant="v2" appName={(id) => apps.find((app) => app.id === id)?.name} />
                <UserMenu
                  user={user}
                  onLogout={logout}
                  variant="pill"
                  workspace={{ name: tenantLabel, home: homeKind, onSwitch: () => setWsOpen(true) }}
                  links={[
                    { href: "/account/dashboard", label: t("web.label.profile_eid"), icon: <UserRound aria-hidden /> },
                    { href: "/account/dashboard#home-profile", label: t("web.label.security"), icon: <ShieldCheck aria-hidden /> },
                    { href: "/account/settings/appearance", label: t("web.label.look_language"), icon: <Palette aria-hidden /> },
                    { href: "/work", label: t("home.work.brand"), icon: <SquarePen aria-hidden /> },
                  ]}
                />
              </div>
            </header>
            <main
              id="main"
              data-work-area
              tabIndex={-1}
              className="relative min-h-0 min-w-0 flex-1 overflow-y-auto px-8 pt-7 pb-12 max-lg:px-4 max-lg:pt-5"
            >
              {children}
            </main>
          </div>
        </div>
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent
            side="left"
            showClose={false}
            aria-describedby={undefined}
            returnFocusTo={drawerTrigger}
            className="w-[288px] overflow-y-auto bg-card p-0"
          >
            <SheetTitle className="sr-only">{t("web.label.app_menu")}</SheetTitle>
            {sidebar(() => setMobileOpen(false))}
          </SheetContent>
        </Sheet>
      </div>
    );
  }

  // The frame is exactly one screen tall and only <main> scrolls. It used to be
  // min-h-dvh, so a long page scrolled the document: the rail went up with the
  // content and slid under the header, instead of staying where it was.
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      {banners}
      <div className="flex min-h-0 flex-1">
        {/* The design system's dual shell: rail and panel run the full height
          on the left, the brand mark on the rail, the organisation in the
          panel's header level with the top bar — and the top bar covers the
          content only. All three chrome pieces share one background, so the
          top band reads as a single surface. */}
        {/* The mark at the top of the rail is the way back to the workspace's
          first screen. It does not open the organisation switcher: the panel's
          card does, and folded, the panel's own initials tile does. */}
        <AppRail
          tiles={appTiles}
          label={t("web.label.apps")}
          edge={user?.edge_views ? <EdgeViews onEmbed={() => setEmbedPreview(true)} /> : undefined}
          brand={
            <Link
              href={homeHref}
              onClick={() => setLastApp(undefined)}
              data-brand=""
              aria-label={brand.name}
              title={brand.name}
              className="grid size-11 place-items-center rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {brandMark}
            </Link>
          }
        />
        {/* The library's rail is `hidden md:flex`; this shell promotes the
          breakpoint to lg and serves a drawer below it. Beside a rail the
          panel is fixed-width, so its own collapse control is hidden — the
          rail already is the icon tier. */}
        <Sidebar
          aria-label={t("web.label.app_menu")}
          header={
            <TenantSwitcher variant="panel" sub={role} current={user?.tenant_id} currentName={tenantLabel}>
              {tenantTile}
            </TenantSwitcher>
          }
          // Always a foot, so its hairline stays level with the rail's.
          footer={groupSwitch() || <div aria-hidden className="h-9" />}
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
            menus={panelMenus}
            pathname={pathname}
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
                {/* Two controls for one function: below lg the button opens the
            drawer, from lg it folds the panel, and aria-expanded has to
            report the state of the thing it actually acts on. */}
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
                  className={cn(
                    BOXED,
                    "hidden lg:inline-flex",
                    !panelOpen && "border-[#dce5ff] bg-accent-soft text-accent dark:border-accent/40",
                  )}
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

/**
 * One of a screen's tabs as a sidebar row (the v2 shell lists the dashboard's
 * overview, activity and profile among the screens): current when the address
 * is that screen with that ?tab=, the first tab being the screen without one.
 */
function TabRow(props: {
  path: string;
  tab: string;
  label: string;
  icon: React.ReactNode;
  row: (active: boolean) => string;
  onNavigate?: () => void;
}) {
  const first = props.tab === (SUB_TABS[props.path]?.[0]?.id || "overview");
  const link = (on: boolean) => (
    <Link
      href={first ? props.path : `${props.path}?tab=${props.tab}`}
      onClick={props.onNavigate}
      aria-current={on ? "page" : undefined}
      className={props.row(on)}
    >
      {props.icon}
      <span className="min-w-0 flex-1 truncate">{props.label}</span>
    </Link>
  );
  // ?tab= is read through useSearchParams, which Next wants inside a boundary.
  return (
    <Suspense fallback={link(false)}>
      <TabRowState {...props} link={link} />
    </Suspense>
  );
}
function TabRowState({ path, tab, link }: { path: string; tab: string; link: (on: boolean) => React.ReactNode }) {
  const pathname = usePathname();
  const open = useSearchParams().get("tab") || SUB_TABS[path]?.[0]?.id || "overview";
  return <>{link(pathname === path && open === tab)}</>;
}

/**
 * The v2 sidebar's foot: what is open and its version — the platform's when
 * Platform is, an installed app's when it is. Only a line: the platform's
 * status and server are the operator console's (shell/system-status).
 */
function SystemFooter({
  name,
  version,
  className = "-mx-3 mt-auto border-t border-line bg-background-subtle px-3 pt-2.5 pb-3",
}: {
  name: string;
  /** An app's own version; left out, the platform's (/health). */
  version?: string;
  className?: string;
}) {
  const health = useSystemHealth();
  const shown = version === undefined ? health?.version : version;
  return (
    <div className={className}>
      <span className="flex h-9 items-center gap-2 px-2 text-xs text-subtle">
        <i
          aria-hidden
          className={cn("size-[7px] shrink-0 rounded-full", health && !health.ok ? "bg-warning-solid" : "tone-teal bg-[var(--tone-fg)]")}
        />
        <span className="truncate font-mono text-[11px] font-semibold">
          {name}
          {shown ? ` v${shown}` : ""}
        </span>
      </span>
    </div>
  );
}

/**
 * The v2 sidebar's head: the workspace, and the picker that changes it — a
 * search, the personal home, the organisations, and the two ways to another
 * (ask to join one, register one). The list is asked for when it opens.
 */
function WorkspacePicker({
  open,
  onOpenChange,
  current,
  name,
  sub,
  home,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  current?: string;
  name: string;
  sub: string;
  home: boolean;
}) {
  const { t } = useI18n();
  const { choices: tenants, switching, failed, switchTo } = useTenants(open);
  const [query, setQuery] = useState("");
  const [asking, setAsking] = useState(false),
    [founding, setFounding] = useState(false);
  const needle = query.trim().toLocaleLowerCase();
  const shown = (tenants || []).filter(
    (option) => !needle || option.name.toLocaleLowerCase().includes(needle) || option.slug.toLocaleLowerCase().includes(needle),
  );
  const homes = shown.filter((option) => isHome(option)),
    orgs = shown.filter((option) => !isHome(option));
  const mark = (text: string, personal: boolean) => (
    <span
      aria-hidden
      className={cn(
        "grid size-[34px] shrink-0 place-items-center bg-accent-soft text-xs font-extrabold text-accent-subtle-foreground",
        personal ? "rounded-full" : "rounded-[10px]",
      )}
    >
      {initialsOf(text)}
    </span>
  );
  const item = (option: { id: string; name: string; slug: string; kind?: string }) => {
    const on = option.id === current,
      personal = isHome(option),
      label = personal ? t("web.label.my_home") : option.name;
    return (
      <button
        key={option.id}
        type="button"
        disabled={switching}
        aria-current={on ? "true" : undefined}
        onClick={() => (on ? onOpenChange(false) : void switchTo(option.id))}
        className={cn(
          "mx-1.5 flex min-h-14 w-[calc(100%-12px)] items-center gap-3 rounded-[14px] p-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
          on ? "bg-accent-soft" : "hover:bg-background-subtle",
        )}
      >
        {mark(label, personal)}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="truncate text-sm text-foreground">{label}</b>
          <span className="truncate text-xs text-subtle">{personal ? t("web.label.home_sub") : option.slug}</span>
        </span>
        {on && (
          <span aria-hidden className="grid size-[22px] shrink-0 place-items-center rounded-full bg-accent text-on-accent">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </button>
    );
  };
  const section = "org-faint px-4 pt-3 pb-1 text-[11px] font-extrabold tracking-[0.08em] uppercase";
  return (
    <>
      <Popover
        open={open}
        onOpenChange={(next) => {
          onOpenChange(next);
          if (!next) setQuery("");
        }}
      >
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-label={`${name} — ${t("web.action.switch_tenant")}`}
            className={cn(
              "flex h-[52px] w-full items-center gap-2.5 rounded-[14px] border px-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
              open ? "border-accent bg-accent-soft" : "border-line bg-background-subtle hover:border-line-strong",
            )}
          >
            {mark(name, home)}
            <span className="flex min-w-0 flex-1 flex-col">
              <b className="truncate text-sm text-foreground">{name}</b>
              <small className="truncate text-xs text-subtle">{sub}</small>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-foreground-subtle" aria-hidden />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={8}
          role="dialog"
          aria-label={t("web.action.switch_tenant")}
          className="w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-[20px] border-line p-0 shadow-xl"
        >
          <label className="flex items-center gap-2.5 border-b border-line px-3.5 py-3">
            <Search className="size-4 shrink-0 text-subtle" aria-hidden />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("web.action.search_tenants")}
              aria-label={t("web.action.search_tenants")}
              className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none"
            />
            <kbd className="rounded-[6px] border border-line px-1.5 py-0.5 font-mono text-[11px] text-subtle">Esc</kbd>
          </label>
          <div className="max-h-[60dvh] overflow-y-auto pb-2">
            {!tenants ? (
              <div role="status" className="flex items-center gap-2 px-4 py-4 text-sm text-subtle">
                <Spinner decorative />
                {t("base.message.loading")}
              </div>
            ) : (
              <>
                {homes.length > 0 && (
                  <>
                    <p className={section}>{t("web.label.personal")}</p>
                    {homes.map(item)}
                  </>
                )}
                {orgs.length > 0 && (
                  <>
                    <p className={section}>{t("web.label.organisations_n", { n: orgs.length })}</p>
                    {orgs.map(item)}
                  </>
                )}
                {!shown.length && (
                  <p role="status" className="px-4 py-4 text-sm text-subtle">
                    {t("web.message.search_empty")}
                  </p>
                )}
              </>
            )}
            {failed && (
              <p role="alert" className="tone-red mx-3 mt-2 rounded-[10px] bg-[var(--tone-soft)] px-3 py-2 text-xs text-[var(--tone-ink)]">
                {failed === "unknown" ? t("web.message.tenant_switch_failed") : failed}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 border-t border-line bg-background-subtle p-3">
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                setAsking(true);
              }}
              className="h-10 rounded-[12px] border border-line-strong bg-surface text-[13px] font-bold text-foreground hover:bg-background-muted"
            >
              {t("me.view.ask_title")}
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                setFounding(true);
              }}
              className="h-10 rounded-[12px] border border-line-strong bg-surface text-[13px] font-bold text-foreground hover:bg-background-muted"
            >
              + {t("me.view.found_title")}
            </button>
          </div>
        </PopoverContent>
      </Popover>
      {asking && <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => setAsking(false)} />}
      {founding && <FoundOrganisationDialog onClose={() => setFounding(false)} />}
    </>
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
// A screen whose tabs the panel lists under its row, as the design draws the
// organisation's dashboard: the first is the screen with no ?tab=.
const SUB_TABS: Record<string, { id: string; label: TranslationKey }[]> = {
  "/organisation/dashboard": [
    { id: "overview", label: "core.dashboard.profile" },
    { id: "activity", label: "home.tab.activity" },
  ],
  // The home's: profile, eID and apps in one tab.
  "/account/dashboard": [
    { id: "overview", label: "home.tab.profile" },
    { id: "activity", label: "home.tab.activity" },
  ],
};
function SubTabs({ path, tabs, onNavigate }: { path: string; tabs: { id: string; label: TranslationKey }[]; onNavigate?: () => void }) {
  const { t } = useI18n();
  const current = useSearchParams().get("tab") || tabs[0].id;
  return (
    <li>
      <ul className="ms-[21px] mt-0.5 mb-1 flex flex-col gap-0.5 border-s-[1.5px] border-line ps-3">
        {tabs.map((tab, index) => {
          const on = current === tab.id;
          return (
            <li key={tab.id}>
              <Link
                href={index === 0 ? path : `${path}?tab=${tab.id}`}
                onClick={onNavigate}
                aria-current={on ? "true" : undefined}
                className={cn(
                  "flex h-8 items-center rounded-[8px] px-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  on
                    ? "bg-[#f6f8ff] font-bold text-accent-subtle-foreground shadow-[inset_2px_0_0_var(--accent)] dark:bg-accent-soft"
                    : "font-semibold text-subtle hover:text-foreground",
                )}
              >
                {t(tab.label)}
              </Link>
            </li>
          );
        })}
      </ul>
    </li>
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
                {item.path === here && SUB_TABS[item.path] && (
                  <Suspense fallback={null}>
                    <SubTabs path={item.path} tabs={SUB_TABS[item.path]} onNavigate={onNavigate} />
                  </Suspense>
                )}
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
 * The panel folded to its icons (the design's «Цэс (хураасан)»): the
 * organisation's initials where the card was, each entry a 44px icon with its
 * name in a tooltip, a hairline between groups, the current one on the accent.
 */
function MiniPanel({ menus, pathname, mark, label }: { menus: MenuItem[]; pathname: string; mark: React.ReactNode; label: string }) {
  const { here, groups } = menuTree(menus, pathname);
  return (
    <nav
      aria-label={label}
      className="hidden w-[72px] shrink-0 flex-col items-center border-r border-line lg:flex"
      style={{ background: "var(--shell-side, var(--card))" }}
    >
      <div className="flex h-[68px] shrink-0 items-center justify-center self-stretch border-b border-line">{mark}</div>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-3 [scrollbar-width:none]">
        {groups.map(({ root, items }, index) => (
          <React.Fragment key={root.id}>
            {index > 0 && <span aria-hidden className="my-1.5 h-px w-6 shrink-0 bg-line" />}
            {items.map((item) => {
              const active = !!item.path && item.path === here;
              const classes = cn(
                "grid size-11 shrink-0 place-items-center rounded-[12px] border outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5",
                active
                  ? "border-[#dce5ff] bg-accent-soft text-accent dark:border-accent/40"
                  : "border-transparent text-subtle hover:bg-background-muted hover:text-foreground",
              );
              return (
                <Tooltip key={item.id} label={item.label} side="right">
                  {item.path ? (
                    <Link href={item.path} aria-label={item.label} aria-current={active ? "page" : undefined} className={classes}>
                      <MenuIcon name={item.icon} />
                    </Link>
                  ) : (
                    <ExternalAnchor href={httpUrl(item.external_url)!} aria-label={item.label} className={classes}>
                      <MenuIcon name={item.icon} />
                    </ExternalAnchor>
                  )}
                </Tooltip>
              );
            })}
          </React.Fragment>
        ))}
      </div>
    </nav>
  );
}

/**
 * The banner an operator's borrowed session wears.
 *
 * Rendered above everything, in a colour nothing else on this platform uses,
 * with no way to dismiss it. That is the whole specification: the person whose
 * account this is — and anybody standing behind them — must be able to see at
 * a glance that what is on the screen is not an ordinary session. It is drawn
 * from `impersonated` on /me, which comes from the session row itself, so no
 * client-side state can turn it off.
 */
function ImpersonationBanner({ active }: { active: boolean }) {
  // Its own useI18n rather than the translate function passed down: the type of
  // `t` is the dictionary's key union, and threading it through a prop turns
  // every call site into a cast.
  const { t } = useI18n();
  if (!active) return null;
  return (
    <Alert
      variant="warning"
      live
      icon={<ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />}
      className="shrink-0 rounded-none border-x-0 border-t-0 px-4 py-2 font-medium"
    >
      {t("web.message.impersonated")}
    </Alert>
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
