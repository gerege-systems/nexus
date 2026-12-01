"use client";

/**
 * The person's portal's frame (BoardShell draws it around every /me/… screen at home): the bar's four
 * sections, notifications and the account, and nothing of the workspace shell. An organisation's screens are
 * the shell's.
 *
 * A distribution develops its own dashboard here: its frontend/ is copied over the core's, so it may replace
 * these files and add its own screens (ownsPath in ./board-shell). The core gives the session (signed in, or
 * sent to /login), the API and the brand.
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell as BellIcon, Gauge, Handshake, LayoutGrid, Settings, BotMessageSquare, Sparkles, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { MESSAGES_READ, getUnreadMessages } from "@/shared/api/messages";
import { onLive } from "@/shared/live";
import { api, type MyNotification } from "@/shell/api";
import { useAccess } from "@/shell/access";
import { withOrgId } from "@/shared/org-path";
import UserMenu from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";
import { MenuFootSlot } from "@/shared/board-side";
import { MenuFoot } from "./side-menu";

// The signed-in person and signing out, handed down by the shell (shell/layout.tsx): Custom draws the
// same account menu as Classic, so the person can switch back, change language or sign out.
export type Account = { user: React.ComponentProps<typeof UserMenu>["user"]; onLogout: () => void };
export const AccountContext = createContext<Account | null>(null);

export const card = "rounded-[18px] border border-line bg-surface";
// The number on a tab or a switch: what waits for the person there.
export function Count({ n, quiet }: { n: number; quiet?: boolean }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[length:var(--t-12)] leading-none font-extrabold",
        quiet ? "bg-surface text-primary" : "bg-[var(--c-yellow)] text-[var(--c-ink)]",
      )}
    >
      {n}
    </span>
  );
}

/** What organisations ask of the person and they have not opened yet: the board's «Хийх». */
export function useAsks() {
  const [asks, setAsks] = useState<MyNotification[] | null>(null);
  useEffect(() => {
    api.getMyNotifications().then(
      (r) => setAsks(r.items.filter((n) => asksSomething(n) && !n.read_at)),
      () => setAsks([]),
    );
  }, []);
  return asks;
}

/** The conversations not read yet, on «Харилцаа»: asked again when one is read. */
function useUnreadMessages() {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const ask = () =>
      getUnreadMessages().then(
        (r) => setUnread(r.count),
        () => undefined,
      );
    ask();
    window.addEventListener(MESSAGES_READ, ask);
    // …and the moment one comes or is read elsewhere (shared/live).
    const unlisten = onLive(["messages"], ask);
    return () => {
      window.removeEventListener(MESSAGES_READ, ask);
      unlisten();
    };
  }, []);
  return unread;
}

/** The account: who and the rest. An organisation is opened from «Миний тохиргоо» › «Харьяалагдах байгууллага». */
function AccountMenu() {
  const account = useContext(AccountContext);
  const { me } = useAccess();
  const { t } = useI18n();
  if (!account) return null;
  const home = !me || isHome({ kind: me.workspace_kind });
  return (
    // The account as a translucent tile on the brand-coloured bar (Contract MN's): its initials,
    // and from lg up the name, in the bar's own on-colour — as big as the organisation shell's (shell/account-menu's bar:
    // 4px around, 10px between, its own height, the chevron 14px).
    <span
      className={cn(
        // The account as esign draws it: a round face on the ground, the name beside it from xl up.
        "flex [&>button]:gap-2 [&>button]:rounded-full! [&>button]:border-line [&>button]:bg-surface! [&>button]:p-1 [&>button]:text-foreground [&>button]:shadow-none xl:[&>button]:pe-3 [&>button:hover]:bg-muted!",
        "[&>button>span:first-child]:size-9 [&>button>span:first-child]:rounded-full [&>button>span:first-child]:bg-[var(--c-yellow)] [&>button>span:first-child]:text-[var(--c-ink)] [&>button>span:first-child]:font-extrabold",
        "[&>button>span:nth-child(2)]:hidden xl:[&>button>span:nth-child(2)]:flex [&>button>span:nth-child(2)_b]:max-w-40 [&>button>svg]:hidden xl:[&>button>svg]:block [&>button>svg]:size-3.5",
      )}
    >
      <UserMenu
        user={account.user}
        onLogout={account.onLogout}
        variant="pill"
        // The board's own screens, not the Classic ones the menu offers by default.
        links={[
          // A person's details first, then the rest of their settings; an organisation's settings open on its record.
          ...(home ? [{ href: "/account/profile", label: t("details.view.person"), icon: <UserRound aria-hidden /> }] : []),
          {
            href: home ? "/account/settings/appearance" : withOrgId(me?.tenant_slug, "/org/settings/general"),
            label: t("board.settings"),
            icon: <Settings aria-hidden />,
          },
        ]}
      />
    </span>
  );
}

const menuFoot = (open: boolean, toggle: () => void) => <MenuFoot open={open} toggle={toggle} />;

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** The bar's round buttons on the ground: white, a hairline rim. */
const round =
  "relative grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-[18px]";

/** The bar's own tiles: notifications, as a square beside the primary action. */
function Bell() {
  const { t } = useI18n();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    const ask = () =>
      api.getMyUnreadCount().then(
        (r) => setUnread(r.unread),
        () => {},
      );
    void ask();
    // A new one, or one read elsewhere, the moment it happens (shared/live).
    return onLive(["notifications"], () => void ask());
  }, []);
  return (
    <Link href="/account/messages/notifications" aria-label={t("board.bell")} title={t("board.bell")} className={round}>
      <BellIcon aria-hidden />
      {unread > 0 ? <span aria-hidden className="absolute top-2 right-2 size-2.5 rounded-full border-2 border-surface bg-danger" /> : null}
    </Link>
  );
}

/**
 * The board's bar (the layout of contract.mn's, 2026-11): the brand and where the person stands,
 * the sections as a row of words, notifications, the primary action, and the account.
 */
export function BoardFrame({
  side: _asked,
  settings: inSettingsScreen,
  services: inServicesScreen,
  messages: inMessages,
  waitingHere = 0,
  waiting = 0,
  aside,
  below,
  places,
  children,
}: {
  side: "me" | "org";
  /** The person's settings (./me-settings): the bar marks «Тохиргоо». */
  settings?: boolean;
  /** «Үйлчилгээ» (./services), on either side: the bar marks it. */
  services?: boolean;
  /** «Харилцаа» (/account/messages, every tab of it): the bar marks it. */
  messages?: boolean;
  /** What waits on the person in this organisation, on «Хийх». */
  waitingHere?: number;
  /** The person's name: the account menu says it now; kept for the screens that pass it. */
  me: string;
  /** What waits in the organisations, on the «Байгууллага» section. */
  waiting?: number;
  /**
   * Ignored: the line under the brand is always where the session really stands (useAccess), so
   * a personal screen opened from an organisation never looks like a switch. Kept for callers.
   */
  sub?: string;
  aside?: React.ReactNode;
  below?: React.ReactNode;
  /** An organisation's places (shell/layout): its own sections, its apps and «Удирдлага», instead of the four. */
  places?: [href: string, label: string, on: boolean, count: number, icon: React.ReactNode][];
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const pathname = usePathname() ?? "";
  const { me, isAdmin } = useAccess();
  const inOrg = !!me && !isHome({ kind: me.workspace_kind });
  // The side is where the session stands, not what the screen asked for: a personal screen opened
  // from an organisation keeps the organisation's bar, so the header always knows where you are.
  const side: "me" | "org" = me ? (inOrg ? "org" : "me") : _asked;
  // A home's person is its owner (Эзэн); in an organisation, its admin or a member.
  const role = t(!inOrg ? "web.role.owner" : isAdmin ? "board.role.admin" : "board.role.member");
  // The workspace on top and what the person is in it under: an organisation's name, or at home the person's own (the
  // platform's name is the left menu's foot, shell/brand-foot).
  const name = inOrg ? me!.tenant_name : me?.name || brand.shortName;
  const where = inOrg ? role : `${t("board.person")} · ${role}`;
  const unread = useUnreadMessages();
  // The person's settings are «Миний тохиргоо»'s rows (the profile, the e-ID record, /me/settings/…); services hold signing.
  const inSettings = !!inSettingsScreen || /^\/account\/(settings|profile|eid)(\/|$)/.test(pathname);
  const inServices = !!inServicesScreen || /^\/account\/(services|sign)(\/|$)/.test(pathname);
  // Four sections on both sides, «Самбар» first (the overview and the report, ./dash-menu), then «Харилцагчид»
  // (the messenger, its partners and requests its filters), «Үйлчилгээ», «Тохиргоо».
  const tabs: [string, string, boolean, number, React.ReactNode][] = places ?? [
    [
      // In an organisation the bar leads to its screens, which are the shell's (docs/PORTALS.md).
      side === "org" ? withOrgId(me?.tenant_slug, "/org/dashboard") : "/account/dashboard",
      t("board.home"),
      !inSettings && !inServices && !inMessages,
      side === "org" ? waitingHere : waiting,
      <Gauge key="i" />,
    ],
    [
      side === "org" ? withOrgId(me?.tenant_slug, "/org/messages") : "/account/messages",
      t("messages.view.title"),
      !!inMessages,
      unread,
      <Handshake key="i" />,
    ],
    [
      side === "org" ? withOrgId(me?.tenant_slug, "/org/services") : "/account/services",
      t("board.services"),
      inServices,
      0,
      <LayoutGrid key="i" />,
    ],
    [
      side === "org" ? withOrgId(me?.tenant_slug, "/org/settings/general") : "/account/profile",
      t("board.settings"),
      inSettings,
      0,
      <Settings key="i" />,
    ],
  ];
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--c-ground)] text-foreground [--board:var(--primary)]">
      {/* The bar (docs/FRONTEND_MODERN.md, esign's): the brand and where the person stands on the left, the
          places as one segmented pill in the middle, the bell and the account on the right — on the page's
          own ground, held at the top while the page scrolls. */}
      <header data-board-head className="sticky top-0 z-30 bg-[var(--c-ground)] pt-[env(safe-area-inset-top)]">
        <div className="flex h-[72px] w-full flex-nowrap items-center gap-3 px-4 lg:px-5">
          <Link
            href={inOrg ? withOrgId(me?.tenant_slug, "/org/dashboard") : "/account/dashboard"}
            className="flex min-w-0 shrink items-center gap-2.5 rounded-[12px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:w-[310px] lg:shrink-0"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
            <img src={brand.logoUrl} width={36} height={36} alt="" className="size-9 shrink-0 rounded-[10px] object-contain" />
            <b className="hidden truncate text-[length:var(--t-20)] leading-none font-extrabold tracking-[-0.03em] text-primary sm:block">
              {brand.shortName}
            </b>
            {/* Where the session stands: the organisation's name, or the person's home. */}
            <span
              title={where}
              className="min-w-0 truncate rounded-full bg-foreground px-2.5 py-1 text-[length:var(--t-12)] leading-none font-bold text-background"
            >
              {name}
            </span>
          </Link>
          {/* The places: one pill, the open one filled in the brand's colour. */}
          <nav
            aria-label={t("board.switch")}
            className="mx-auto hidden shrink-0 items-center gap-1 rounded-[16px] border border-line bg-surface p-1 shadow-xs md:flex"
          >
            {tabs.map(([href, label, on, count, icon]) => (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex h-10 items-center gap-2 rounded-[12px] px-3.5 text-[length:var(--t-14)] font-bold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-4",
                  on ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
                )}
              >
                {icon}
                <span className="hidden lg:inline">{label}</span>
                <span className="sr-only lg:hidden">{label}</span>
                <Count n={count} />
              </Link>
            ))}
          </nav>
          <span className="ms-auto flex shrink-0 items-center gap-2 md:ms-0 lg:w-[310px] lg:justify-end">
            {aside}
            {/* What the person's AI assistants sent («Харилцаа» › «AI-аас ирсэн»): theirs alone, beside the bell. */}
            {side === "me" ? (
              <Link
                href="/account/messages/received"
                aria-label={t("home.received.title")}
                title={t("home.received.title")}
                className={round}
              >
                <BotMessageSquare aria-hidden />
              </Link>
            ) : (
              // «Work», the assistant's dashboard (/work, src/features/work): an organisation's, beside the bell.
              <Link href="/work" aria-label={t("home.work.brand")} title={t("home.work.brand")} className={round}>
                <Sparkles aria-hidden />
              </Link>
            )}
            <Bell />
            <AccountMenu />
          </span>
        </div>
      </header>
      {below}
      {/* data-board-area: where the core's own screens stand in this frame — a distribution's theme.css
          restyles them under it (docs/DISTRIBUTION.md, «Цөмийн дэлгэц самбарын хүрээнд»). */}
      <main
        id="main"
        data-board-area
        className={cn(
          "mx-auto flex w-full flex-col gap-4 pb-[calc(7rem+env(safe-area-inset-bottom))] md:pb-16",
          // One width for every screen in the frame, the header's too; a screen in three columns fills it.
          // The whole width, as the bar; a screen in three columns (./side-menu, data-three) brings its own margins, the messenger none (app/board-area.css).
          "px-4 pt-8 sm:px-6 lg:has-[[data-three]]:p-0",
        )}
      >
        {/* A screen's own left menu (the messenger's) takes the board menu's foot. */}
        <MenuFootSlot.Provider value={menuFoot}>{children}</MenuFootSlot.Provider>
      </main>
      {/* A phone's places: the same four along the bottom, an icon over its name (esign's phone bar). */}
      <nav
        aria-label={t("board.switch")}
        className="nx-tab-pill fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs.map(([href, label, on, count, icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative flex h-16 flex-col items-center justify-center gap-1 text-[length:var(--t-12)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-5",
              on ? "font-extrabold text-primary" : "font-semibold text-foreground",
            )}
          >
            {icon}
            <span className="max-w-full truncate px-1">{label}</span>
            {count ? (
              <span className="absolute top-1.5 left-1/2 ml-2.5">
                <Count n={count} />
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
