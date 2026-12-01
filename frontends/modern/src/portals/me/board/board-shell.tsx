"use client";

/**
 * The person's portal: every screen a person opens at home, in the board's frame (shell/layout.tsx
 * hands them here instead of drawing the workspace shell). The bar's four sections lead to the person's own
 * screens (/me/…); beside a screen, the rest of its menu group («Миний тохиргоо») or its app's screens. An
 * organisation's screens are the workspace shell's, never this frame's.
 */

import React from "react";

import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { MenuIcon } from "@/shell/icons";
import { AccountContext, BoardFrame, useAsks, type Account } from "./frame";
import { SideMenu, WithMenu } from "./side-menu";

/**
 * The paths a distribution draws in a frame of its own (its /home, /<handle>): the shell steps aside for them
 * (docs/DISTRIBUTION.md). The core's own person screens are all /me/…, in BoardShell.
 */
export function ownsPath(_pathname: string): boolean {
  return false;
}

/** The shell hands Custom the person and signing out (frame.tsx, the account menu). */
export function BoardAccount({ user, onLogout, children }: { user: Account["user"]; onLogout: () => void; children: React.ReactNode }) {
  return <AccountContext.Provider value={{ user, onLogout }}>{children}</AccountContext.Provider>;
}

export type BoardMenu = {
  id?: string;
  parent_id?: string;
  app_id?: string;
  app_name?: string;
  label: string;
  path?: string;
  /** A lucide name, as the backend's menu gives it (shell/icons). */
  icon?: string;
  order: number;
};

/** The bar's own sections (frame.tsx): a menu row that leads to one is not said again beside the screen. */
const SECTIONS = ["/account/dashboard", "/account/messages", "/account/services"];
/** The platform's own rows: grouped as the menu groups them («Миний тохиргоо»), not all under one app. */
const PLATFORM = "nexus.platform";

/** The bar's «Тохиргоо» (frame.tsx marks the same). */
const SETTINGS = /^\/account\/(settings|profile|eid)(\/|$)/;

const holds = (pathname: string, path: string) => pathname === path || pathname.startsWith(`${path}/`) || pathname.startsWith(`${path}?`);

/**
 * The screens beside the open one: its group's (the person's settings), or its app's. The longest path that
 * holds the address is the screen that is open.
 */
function sideRows(pathname: string, menus: BoardMenu[], group = pathname) {
  const rows = menus.filter((m) => m.path && !SECTIONS.includes(m.path));
  const at = (path: string) => rows.filter((m) => holds(path, m.path!)).sort((a, b) => b.path!.length - a.path!.length)[0];
  const here = at(group);
  if (!here) return { rows: [], here: undefined, label: "" };
  const own = here.app_id === PLATFORM ? (m: BoardMenu) => m.parent_id === here.parent_id : (m: BoardMenu) => m.app_id === here.app_id;
  const title = here.app_id === PLATFORM ? menus.find((m) => m.id && m.id === here.parent_id)?.label : here.app_name;
  // Drawn for a screen of the group that is no row of it (an e-ID page under «Тохиргоо»): no row is marked.
  return { rows: rows.filter(own).sort((a, b) => a.order - b.order), here: at(pathname) === here ? here : undefined, label: title || "" };
}

/**
 * A screen in the board: the screens beside it as a menu on the left, the screen beside it, the picked item
 * at the right edge (./side-menu WithMenu, the layout of contract.mn's settings). One screen alone needs no menu.
 */
function WithSide({ pathname, menus, children }: { pathname: string; menus: BoardMenu[]; children: React.ReactNode }) {
  const { t } = useI18n();
  // The 3-panel standard: every screen with a menu — its group's, its app's even when it has one screen, or
  // «Тохиргоо»'s for the settings' screens that are no row of it (e-ID's pages).
  const own = sideRows(pathname, menus);
  const { rows, here, label } = own.rows.length || !SETTINGS.test(pathname) ? own : sideRows(pathname, menus, "/account/profile");
  if (rows.length === 0) return <>{children}</>;
  return (
    <WithMenu
      menu={
        // As «Нүүр»'s and «Үйлчилгээ»'s menus (./side-menu SideMenu): a list from lg up, a tray of tiles below it.
        <SideMenu
          label={label}
          // «Миний тохиргоо»'s line; an app's menu has none of its own.
          sub={SETTINGS.test(pathname) ? t("board.note.settings") : undefined}
          current={here?.path ?? ""}
          items={rows.map((m) => ({ key: m.path!, href: m.path!, icon: <MenuIcon name={m.icon} />, label: m.label }))}
        />
      }
    >
      {children}
    </WithMenu>
  );
}

/** The person's home, where signing in lands. */
export const PERSON_HOME = "/account/dashboard";

/**
 * An organisation in the same frame as a person's home (the owner, 2026-12-01: «байгууллагын орчныг хувийн орчинтой
 * ижил болго»): no app rail, no header of its own — its places in the bar, the open place's screens down the left.
 */
export type OrgBoard = {
  places: NonNullable<React.ComponentProps<typeof BoardFrame>["places"]>;
  rows: { path: string; label: string; icon?: string }[];
  title: string;
  sub?: string;
  /** «Удирдлага», the bar's ⚙. */
  settings?: { href: string; label: string; on: boolean };
};

export function BoardShell({
  pathname,
  menus,
  org,
  children,
}: {
  pathname: string;
  menus: BoardMenu[];
  org?: OrgBoard;
  children: React.ReactNode;
}) {
  const { me } = useAccess();
  const asks = useAsks();
  // «Харилцагчид» is a section of the bar, the messenger the whole width: its partners and requests are its own filters.
  const messages = pathname === "/account/messages" || pathname.startsWith("/account/messages/");
  // «Самбар»: the overview and the report, the bar's section with its own two-row menu.
  // «Нүүр» is the desk, whole (shared/desk, portals/me/home/desk-me); «Тайлан ба мониторинг» the bar's 📊, one panel.
  const desk = pathname === PERSON_HOME || pathname === "/account/overview";
  if (org) {
    const inMessages = /^\/org\/[^/]+\/messages(\/|$)/.test(pathname);
    // «Нүүр» is the desk, whole (shared/desk); «Тайлан ба мониторинг» the bar's 📊, one panel of its own.
    const desk = /^\/org\/[^/]+\/dashboard\/?$/.test(pathname);
    const report = /^\/org\/[^/]+\/(overview|reports)(\/|$)/.test(pathname);
    if (desk || report)
      return (
        <BoardFrame
          side="org"
          me={me?.name || ""}
          places={report ? org.places.map((p) => [p[0], p[1], false, p[3], p[4]]) : org.places}
          settingsPlace={org.settings}
        >
          {children}
        </BoardFrame>
      );
    const here = org.rows.filter((r) => holds(pathname, r.path)).sort((a, b) => b.path.length - a.path.length)[0];
    return (
      <BoardFrame side="org" me={me?.name || ""} places={org.places} settingsPlace={org.settings} messages={inMessages}>
        {inMessages || org.rows.length === 0 ? (
          children
        ) : (
          <WithMenu
            menu={
              <SideMenu
                label={org.title}
                sub={org.sub}
                current={here?.path ?? ""}
                items={org.rows.map((r) => ({ key: r.path, href: r.path, icon: <MenuIcon name={r.icon} />, label: r.label }))}
              />
            }
          >
            {children}
          </WithMenu>
        )}
      </BoardFrame>
    );
  }
  return (
    <BoardFrame side="me" me={me?.name || ""} waiting={asks?.length ?? 0} messages={messages}>
      {messages || desk ? (
        children
      ) : (
        <WithSide pathname={pathname} menus={menus}>
          {children}
        </WithSide>
      )}
    </BoardFrame>
  );
}
