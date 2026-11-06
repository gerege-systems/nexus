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
import { Building2 } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { api, type MyNotification } from "@/shell/api";
import UserMenu from "@/shell/user-menu";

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

function AccountMenu() {
  const account = useContext(AccountContext);
  if (!account) return null;
  return (
    <span className="ml-auto">
      <UserMenu user={account.user} onLogout={account.onLogout} variant="pill" />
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

/** The board's bar: the brand, «Би | Байгууллага», and what the page puts beside them. */
export function BoardFrame({
  side,
  me,
  waiting = 0,
  aside,
  below,
  wide,
  children,
}: {
  side: "me" | "org";
  /** A core screen inside the board: its own width, not the board's column. */
  wide?: boolean;
  me: string;
  /** What waits in the organisations, on the «Байгууллага» switch. */
  waiting?: number;
  aside?: React.ReactNode;
  below?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const on = "bg-[var(--board)] font-bold text-on-accent";
  return (
    <div
      className={cn(
        "flex min-h-dvh flex-col border-t-4 border-[var(--board)] bg-background text-foreground [--board:var(--accent)]",
        side === "me" && "tone-teal [--board:var(--tone-fg)]",
      )}
    >
      <header className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-3 border-b border-line bg-surface px-4 py-2 sm:px-8">
        <span className="flex items-center gap-2.5 text-base font-extrabold">
          {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's own logo */}
          <img src={brand.logoUrl} alt="" className="size-8 rounded-full" />
          {brand.shortName}
        </span>
        <nav aria-label={t("board.switch")} className="flex gap-1 rounded-[14px] bg-surface-hover p-1">
          <Link
            href="/board"
            aria-current={side === "me" ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-2 rounded-[11px] px-[18px] text-sm font-semibold",
              side === "me" ? on : "text-subtle",
            )}
          >
            <span className="grid size-[22px] place-items-center rounded-full bg-surface text-[10px] font-extrabold text-[var(--board)]">
              {initials(me)}
            </span>
            {t("board.me")}
          </Link>
          <Link
            href="/board/org"
            aria-current={side === "org" ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-2 rounded-[11px] px-[18px] text-sm font-semibold",
              side === "org" ? on : "text-subtle",
            )}
          >
            <span className="grid size-[22px] place-items-center rounded-md bg-surface text-accent [&>svg]:size-[13px]">
              <Building2 aria-hidden />
            </span>
            {t("board.org")}
            <Count n={waiting} quiet={side === "org"} />
          </Link>
        </nav>
        {aside}
        <AccountMenu />
      </header>
      {below}
      <main
        id="main"
        className={cn("mx-auto flex w-full flex-col gap-5 px-4 pt-8 pb-16 sm:px-8", wide ? "max-w-[1440px]" : "max-w-[1040px]")}
      >
        {children}
      </main>
    </div>
  );
}
