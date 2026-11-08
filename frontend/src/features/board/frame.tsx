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
import { Bell as BellIcon, Settings, UserRound } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { api, type MyNotification } from "@/shell/api";
import { useAccess } from "@/shell/access";
import UserMenu from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";
import { WorkspacePopup } from "./workspace-popup";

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
        "[&>button]:h-[52px] [&>button]:rounded-[14px] [&>button]:border-accent/30 [&>button]:bg-accent-soft [&>button]:p-1.5 [&>button]:pe-2.5",
        "[&>button>span:first-child]:size-10 [&>button>span:first-child]:rounded-[10px] [&>button>span:first-child]:bg-surface",
      )}
    >
      <UserMenu
        user={account.user}
        onLogout={account.onLogout}
        variant="pill"
        // The board's own screens, not the Classic ones the menu offers by default.
        links={[
          { href: "/board/settings", label: t("profile.title"), icon: <UserRound aria-hidden /> },
          {
            href: home ? "/board/settings/security" : "/board/org/settings",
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
      href="/account/requests"
      aria-label={t("board.bell")}
      title={t("board.bell")}
      className="relative grid size-11 place-items-center rounded-xl border border-line bg-surface text-foreground hover:bg-surface-hover [&>svg]:size-[18px]"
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
  side,
  settings: inSettingsScreen,
  report: inReportScreen,
  services: inServices,
  section,
  waitingHere = 0,
  waiting = 0,
  sub,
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
  /** Under the brand: where the person stands (an organisation's name); «Хувь хүн» by default. */
  sub?: string;
  aside?: React.ReactNode;
  below?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const pathname = usePathname() ?? "";
  // Three sections on both sides, each the side's own: the person's, or the organisation's.
  const inSettings =
    side === "me" ? inSettingsScreen || pathname.startsWith("/account/settings") : section === "manage" || section === "people";
  const inReport = side === "me" ? !!inReportScreen : section === "overview" || section === "reports";
  const tabs: [string, string, boolean, number][] = [
    [
      side === "org" ? "/board/org" : "/board",
      t("board.home"),
      !inSettings && !inReport && !inServices,
      side === "org" ? waitingHere : waiting,
    ],
    ["/board/services", t("board.services"), !!inServices, 0],
    [side === "org" ? "/board/org/overview" : "/board/report", t("board.report"), inReport, 0],
    [side === "org" ? "/board/org/settings" : "/board/settings", t("board.settings"), inSettings, 0],
  ];
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground [--board:var(--accent)]">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex min-h-[72px] w-full max-w-[1240px] flex-wrap items-center gap-x-8 gap-y-2 px-4 sm:px-6">
          {/* One width whatever the line under it says, so the sections never move between screens. */}
          <Link href="/board" className="flex w-[200px] shrink-0 items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's own logo */}
            <img src={brand.logoUrl} alt="" className="size-8 shrink-0 rounded-full" />
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="truncate text-lg font-extrabold tracking-[-0.02em]">{brand.shortName}</b>
              <small className="truncate text-[11.5px] text-subtle" title={sub || undefined}>
                {sub || t("board.person")}
              </small>
            </span>
          </Link>
          <nav aria-label={t("board.switch")} className="flex items-stretch gap-7 self-stretch">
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
          <span className="ml-auto flex items-center gap-3">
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
        className={cn("mx-auto flex w-full flex-col gap-4 px-4 pt-8 pb-16 sm:px-6", wide ? "max-w-[1440px]" : "max-w-[1240px]")}
      >
        {children}
      </main>
    </div>
  );
}
