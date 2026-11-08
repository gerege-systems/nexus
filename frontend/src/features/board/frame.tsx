"use client";

/**
 * «2 самбар» — the frame of /board: the person's board («Би») and the organisation's
 * («Байгууллага»), one switch between them, and nothing of the workspace shell
 * (shell/layout.tsx steps aside for /board, as it does for /work).
 *
 * A distribution develops its own dashboard here: its frontend/ is copied over the core's,
 * so it may replace these files and add any screen under app/(board)/board/. The core
 * gives the session (signed in, or sent to /login), the API and the brand.
 */

import React, { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell as BellIcon, ChartColumn, House, LayoutGrid, Settings } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { api, type MyNotification } from "@/shell/api";
import { useAccess } from "@/shell/access";
import UserMenu from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";
import { WorkspacePopup } from "./workspace-popup";
import { tileOff, tileOn, tray } from "./side-menu";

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

/** The account: who, the workspace with a way to change it (./workspace-popup), the rest. */
function AccountMenu() {
  const account = useContext(AccountContext);
  const { me } = useAccess();
  const { t } = useI18n();
  const [switching, setSwitching] = useState(false);
  if (!account) return null;
  const home = !me || isHome({ kind: me.workspace_kind });
  return (
    // The account drawn as the workspace card in the menu it opens: a square-cornered card, its
    // initials on a white tile.
    <span
      className={cn(
        "[&>button]:h-[52px] [&>button]:rounded-[14px] [&>button]:border-accent/30 [&>button]:bg-accent-soft [&>button]:p-[5px] [&>button]:pe-2.5",
        "[&>button>span:first-child]:size-10 [&>button>span:first-child]:rounded-[10px] [&>button>span:first-child]:bg-surface",
        // The name and address from lg up, as the shell shows them: below that the bar keeps one line.
        "[&>button>span:nth-child(2)_b]:max-w-48",
      )}
    >
      <UserMenu
        user={account.user}
        onLogout={account.onLogout}
        variant="pill"
        // The board's own screens, not the Classic ones the menu offers by default.
        links={[
          {
            href: home ? "/board/settings" : "/board/org/settings",
            label: t("board.settings"),
            icon: <Settings aria-hidden />,
          },
        ]}
        workspace={{ name: home ? t("board.ws.home") : me?.tenant_name || "", home, onSwitch: () => setSwitching(true) }}
      />
      <WorkspacePopup open={switching} current={me?.tenant_id} onClose={() => setSwitching(false)} />
    </span>
  );
}

export const initials = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/** The bar's own tiles: notifications, as a square beside the primary action. */
function Bell() {
  const { t } = useI18n();
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    api.getMyUnreadCount().then(
      (r) => setUnread(r.unread),
      () => {},
    );
  }, []);
  return (
    <Link
      href="/board/notifications"
      aria-label={t("board.bell")}
      title={t("board.bell")}
      className="relative grid size-[52px] place-items-center rounded-xl border border-line bg-surface text-foreground hover:bg-surface-hover [&>svg]:size-[18px]"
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
  report: inReportScreen,
  services: inServices,
  section,
  waitingHere = 0,
  waiting = 0,
  aside,
  below,
  wide,
  children,
}: {
  side: "me" | "org";
  /** The person's settings (./me-settings): the bar marks «Тохиргоо». */
  settings?: boolean;
  /** The person's report (./me-report): the bar marks «Тайлан». */
  report?: boolean;
  /** «Үйлчилгээ» (./services), on either side: the bar marks it. */
  services?: boolean;
  /** The organisation's section open now (org.tsx), which the bar marks. */
  section?: "todo" | "overview" | "signing" | "people" | "reports" | "manage" | null;
  /** What waits on the person in this organisation, on «Хийх». */
  waitingHere?: number;
  /** A core screen inside the board: its own width, not the board's column. */
  wide?: boolean;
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
  const where = `${inOrg ? me!.tenant_name : t("board.person")} · ${role}`;
  // Three sections on both sides, each the side's own: the person's, or the organisation's.
  const inSettings = !!inSettingsScreen || pathname.startsWith("/account/settings") || section === "manage" || section === "people";
  const inReport = !!inReportScreen || section === "overview" || section === "reports";
  const tabs: [string, string, boolean, number, React.ReactNode][] = [
    [
      side === "org" ? "/board/org" : "/board",
      t("board.home"),
      !inSettings && !inReport && !inServices,
      side === "org" ? waitingHere : waiting,
      <House key="i" />,
    ],
    ["/board/services", t("board.services"), !!inServices, 0, <LayoutGrid key="i" />],
    [side === "org" ? "/board/org/overview" : "/board/report", t("board.report"), inReport, 0, <ChartColumn key="i" />],
    [side === "org" ? "/board/org/settings" : "/board/settings", t("board.settings"), inSettings, 0, <Settings key="i" />],
  ];
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [--board:var(--accent)]">
      {/* Held at the top while the page scrolls, on a phone too: where you are never scrolls away. */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex min-h-[72px] w-full max-w-[1240px] flex-nowrap items-center gap-x-4 px-4 sm:px-6 lg:gap-x-8">
          {/* One width whatever the line under it says, so the sections never move between screens. */}
          <Link href="/board" className="flex w-[200px] min-w-0 shrink items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's own logo */}
            <img src={brand.logoUrl} alt="" className="size-8 shrink-0 rounded-full" />
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="truncate text-lg font-extrabold tracking-[-0.02em]">{brand.shortName}</b>
              <small className="truncate text-[11.5px] text-subtle" title={where}>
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
                  "flex items-center gap-2 text-[15px] whitespace-nowrap",
                  on ? "font-bold text-foreground shadow-[inset_0_-2px_0_var(--board)]" : "font-semibold text-subtle hover:text-foreground",
                )}
              >
                {label}
                <Count n={count} />
              </Link>
            ))}
          </nav>
          {/* A tablet's: the same as a tray of tiles, to keep the bar on one line. */}
          <nav aria-label={t("board.switch")} className={cn(tray, "hidden md:flex lg:hidden")}>
            {tabs.map(([href, label, on, count, icon]) =>
              on ? (
                <Link key={href} href={href} aria-current="page" className={tileOn}>
                  {icon}
                  {label}
                  <Count n={count} />
                </Link>
              ) : (
                <Link key={href} href={href} aria-label={label} title={label} className={tileOff}>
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
            <Bell />
            <span aria-hidden className="h-7 w-px bg-line" />
            <AccountMenu />
          </span>
        </div>
      </header>
      {below}
      <main
        id="main"
        className={cn("mx-auto flex w-full flex-col gap-4 px-4 pt-8 pb-28 sm:px-6 md:pb-16", wide ? "max-w-[1440px]" : "max-w-[1240px]")}
      >
        {children}
      </main>
      {/* Where the session stands, as a watermark in the corner of the work area: always in view,
          never in the way (no pointer, not read aloud — the bar says it in words). */}
      {me ? (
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
      {/* A phone's sections: the same four as a tab bar along the bottom. */}
      <nav
        aria-label={t("board.switch")}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {tabs.map(([href, label, on, count, icon]) => (
          <Link
            key={href}
            href={href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "relative flex h-16 flex-col items-center justify-center gap-1 text-[13px] [&>svg]:size-6",
              on ? "font-bold text-[var(--board)]" : "font-semibold text-subtle",
            )}
          >
            {icon}
            {label}
            {count ? (
              <span className="absolute top-2 left-1/2 ml-2">
                <Count n={count} />
              </span>
            ) : null}
          </Link>
        ))}
      </nav>
    </div>
  );
}
