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
import { Bell as BellIcon, Gauge, Handshake, LayoutGrid, Settings, BotMessageSquare, UserRound } from "lucide-react";
import { cn } from "@gerege-systems/ui";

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
import { tabPill, tabPillItem, tabPillOff, tabPillRaised } from "@/shared/tab-pill";
import { MenuFootSlot } from "@/shared/board-side";
import { MenuFoot, tileOff, tileOn, tray } from "./side-menu";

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
        "rounded-full px-[7px] py-px text-[11.5px] font-bold",
        quiet ? "bg-surface text-accent" : "tone-amber bg-[var(--tone-fg)] text-on-accent",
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
    // From lg over the right column, as wide as it, as an organisation's (app/shell-head.css data-account-side).
    <span
      data-account-side=""
      className={cn(
        "flex [&>button]:gap-2.5 [&>button]:rounded-[14px]! [&>button]:border-on-accent/25 [&>button]:bg-on-accent/12! [&>button]:p-1 [&>button]:pe-2.5 [&>button]:text-on-accent [&>button]:shadow-none [&>button:hover]:bg-on-accent/20! [&>button[data-state=open]]:border-on-accent/40 [&>button[data-state=open]]:bg-on-accent/20!",
        "[&>button_*]:text-on-accent [&>button>span:first-child]:size-9 [&>button>span:first-child]:rounded-full [&>button>span:first-child]:bg-on-accent/15",
        // The name and address from lg up, as the shell shows them: below that the bar keeps one line.
        "[&>button>span:nth-child(2)_b]:max-w-60 [&>button>svg]:size-3.5",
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

/** The bar's tiles on the brand colour: translucent, with a hairline rim (Contract MN's bar). */
const glass =
  "rounded-xl border border-on-accent/25 bg-on-accent/12 text-on-accent backdrop-blur-sm transition-colors hover:bg-on-accent/20";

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
    <Link
      href="/account/messages/notifications"
      aria-label={t("board.bell")}
      title={t("board.bell")}
      className={glass + " relative grid size-11 place-items-center [&>svg]:size-[18px]"}
    >
      <BellIcon aria-hidden />
      {unread > 0 ? <span aria-hidden className="absolute top-2.5 right-2.5 size-2 rounded-full bg-danger" /> : null}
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
  const tabs: [string, string, boolean, number, React.ReactNode][] = [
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
    <div className="flex min-h-dvh flex-col bg-background text-foreground [--board:var(--accent)]">
      {/* Held at the top while the page scrolls, on a phone too: where you are never scrolls away. In the
          deployment's own colour, as Contract MN's bar: the brand is the frame, the page the work. */}
      <header data-board-head className="sticky top-0 z-30 bg-[var(--board)] pt-[env(safe-area-inset-top)] text-on-accent">
        {/* As wide as the work area under it, so the logo and the account stand over its edges. */}
        <div className="flex min-h-[72px] w-full flex-nowrap items-center gap-x-4 px-4 sm:px-6 lg:gap-x-8 lg:px-5">
          {/* One width whatever the line under it says, so the sections never move between screens. On a computer the
              sections start where the work area's screen does: the side menu's 310px and its 24px margin
              (./side-menu), less the bar's 20px edge and 32px gap. */}
          <Link
            href={inOrg ? withOrgId(me?.tenant_slug, "/org/dashboard") : "/account/dashboard"}
            className="flex w-[200px] min-w-0 shrink items-center gap-2.5 lg:w-[282px] lg:shrink-0 [[data-menu-folded]_&]:lg:-ms-0.5 [[data-menu-folded]_&]:lg:w-[46px]"
          >
            {/* The workspace's letters on a white disc: the organisation's, or the person's at home. */}
            <span
              aria-hidden
              className="grid size-9 shrink-0 place-items-center rounded-full bg-on-accent text-[13px] font-extrabold text-accent shadow-sm"
            >
              {initials(name)}
            </span>
            {/* The menu folded to its 72px (./side-menu): the letters alone over it, the sections where the screen starts. */}
            <span className="flex min-w-0 flex-col leading-tight [[data-menu-folded]_&]:lg:hidden">
              {/* The workspace's name a step over the chosen text size (as the header's sections), bold (as the account menu names the person). */}
              <b className="truncate text-[length:var(--fs-nav)] leading-[1.25] font-bold">{name}</b>
              <small className="truncate text-[11.5px] text-on-accent/75" title={where}>
                {where}
              </small>
            </span>
          </Link>
          {/* A desktop's sections as words, the active one underlined. */}
          <nav aria-label={t("board.switch")} className="hidden shrink-0 items-stretch gap-7 self-stretch lg:flex">
            {tabs.map(([href, label, on, count]) => (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 text-[length:var(--fs-nav)] whitespace-nowrap",
                  on ? "font-bold shadow-[inset_0_-3px_0_currentColor]" : "font-semibold text-on-accent/75 hover:text-on-accent",
                )}
              >
                {label}
                <Count n={count} />
              </Link>
            ))}
          </nav>
          {/* A tablet's: the same as a tray of tiles, to keep the bar on one line. */}
          <nav aria-label={t("board.switch")} className={cn(tray, "hidden border-on-accent/20 bg-on-accent/10 md:flex lg:hidden")}>
            {tabs.map(([href, label, on, count, icon]) =>
              on ? (
                <Link
                  key={href}
                  href={href}
                  aria-current="page"
                  className={cn(tileOn, "border-transparent bg-surface text-[var(--board)]")}
                >
                  {icon}
                  {label}
                  <Count n={count} />
                </Link>
              ) : (
                <Link
                  key={href}
                  href={href}
                  aria-label={label}
                  title={label}
                  className={cn(tileOff, "bg-transparent text-on-accent shadow-none hover:bg-on-accent/10")}
                >
                  {icon}
                  {count ? (
                    <span className="absolute -top-1.5 -right-1.5">
                      <Count n={count} />
                    </span>
                  ) : null}
                </Link>
              ),
            )}
          </nav>
          <span className="ml-auto flex shrink-0 items-center gap-3">
            {aside}
            {/* What the person's AI assistants sent («Мессеж» › «AI-аас ирсэн»): theirs alone, beside the bell. */}
            {side === "me" ? (
              <Link
                href="/account/messages/received"
                aria-label={t("home.received.title")}
                title={t("home.received.title")}
                className={glass + " grid size-11 place-items-center [&>svg]:size-[18px]"}
              >
                <BotMessageSquare aria-hidden />
              </Link>
            ) : null}
            <Bell />
            <span aria-hidden className="h-7 w-px bg-on-accent/25" />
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
      {/* Where the session stands, as a watermark in the corner of the work area: always in view,
          never in the way (no pointer, not read aloud — the bar says it in words). Not over a conversation's
          wallpaper and composer: the messenger's head already names whom it is with. */}
      {me && !inMessages ? (
        <div
          aria-hidden
          className="pointer-events-none fixed right-6 bottom-24 z-0 flex max-w-[60vw] flex-col items-end text-right opacity-[0.07] select-none md:bottom-6"
        >
          <span className="truncate text-[44px] leading-none font-black tracking-[-0.03em] max-md:text-[28px]">
            {inOrg ? me.tenant_name : t("board.person")}
          </span>
          <span className="mt-1.5 text-[15px] font-extrabold tracking-[0.12em] uppercase max-md:text-[11px]">
            {`${t(inOrg ? "board.ws.org_kind" : "board.ws.home_kind")} · ${role}`}
          </span>
        </div>
      ) : null}
      {/* A phone's sections: the same four as a floating tab bar along the bottom. */}
      <nav aria-label={t("board.switch")} className={cn(tabPill, "nx-tab-pill md:hidden")}>
        {tabs.map(([href, label, on, count, icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={cn(
              tabPillItem,
              on ? cn(tabPillRaised, "bg-[color-mix(in_oklab,var(--board)_14%,var(--color-surface))] text-[var(--board)]") : tabPillOff,
            )}
          >
            {icon}
            {label}
            {count ? (
              <span className="absolute top-1 left-1/2 ml-2">
                <Count n={count} />
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
