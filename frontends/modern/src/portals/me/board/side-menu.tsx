"use client";

/**
 * A settings screen's menu: a list down the left from lg up; below that, one row of tiles — the
 * part that is open as a pill with its name, the others as icons (the layout of contract.mn's
 * phone bar).
 */

import React, { createContext, useContext } from "react";
import Link from "next/link";
import { PanelLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { IconButton } from "@/components/ui/icon-button";
import { BOARD_SIDE, MenuHead, menuTitle, useMenuFold } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import { GroupModeSwitch } from "@/shell/group-mode-switch";

export { MenuHead, menuTitle };
import { SideDefault } from "./side-default";

/** A row: a link, or with onSelect a button that changes the screen in place (a filter). */
export type SideItem = {
  key: string;
  href: string;
  icon: React.ReactNode;
  label: string;
  onSelect?: () => void;
  group?: string;
  /** What waits there (unread), as a number beside it. */
  count?: number;
};

/** An item's count: a dot of a number, at a tile's corner or a row's end. */
function Badge({ n, corner }: { n?: number; corner?: boolean }) {
  if (!n) return null;
  return (
    <span
      className={cn(
        "grid h-5 min-w-5 place-items-center rounded-full bg-[var(--c-yellow)] px-1.5 text-[length:var(--t-12)] font-extrabold text-[var(--c-ink)]",
        corner ? "absolute -top-1 -right-1" : "ms-auto",
      )}
    >
      {n > 99 ? "99+" : n}
    </span>
  );
}

/** A row as a link, or as a button when it filters in place. */
function Row({
  item,
  className,
  children,
  ...rest
}: { item: SideItem; className: string; children: React.ReactNode } & React.AriaAttributes & { title?: string }) {
  return item.onSelect ? (
    <button type="button" onClick={item.onSelect} className={cn(className, "text-left")} {...rest}>
      {children}
    </button>
  ) : (
    <Link href={item.href} className={className} {...rest}>
      {children}
    </Link>
  );
}

/** The computer's menu folded to its icons (WithMenu's fold): the rows their icon alone, no headings or note. */
const Folded = createContext(false);

export function SideMenu({
  label,
  sub,
  note,
  items,
  current,
}: {
  label: string;
  /** A line under its name at the head, as a screen's title has one. */
  sub?: string;
  note?: string;
  items: SideItem[];
  current: string;
}) {
  const folded = useContext(Folded);
  if (folded)
    return (
      <nav aria-label={label} data-board-menu className="hidden flex-col items-center gap-1 lg:flex">
        {items.map((item) => (
          <Row
            key={item.key}
            item={item}
            aria-label={item.label}
            aria-current={item.key === current ? "page" : undefined}
            title={item.label}
            className={cn(
              "relative grid size-11 place-items-center rounded-[10px] [&>svg]:size-[18px]",
              item.key === current
                ? "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-foreground"
                : "text-foreground/80 hover:bg-surface-hover",
            )}
          >
            {item.icon}
            <Badge n={item.count} corner />
          </Row>
        ))}
      </nav>
    );
  return (
    <nav aria-label={label} data-board-menu className="flex flex-col gap-2">
      <div className={cn(tray, "max-w-full self-start overflow-x-auto lg:hidden")}>
        {items.map((item) =>
          item.key === current ? (
            <Row key={item.key} item={item} aria-current="page" className={tileOn}>
              {item.icon}
              {/* One line, as contract.mn's menu: a long label («Мэдээлэл ба хуваалцалт») ends in an ellipsis, never wraps. */}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <Badge n={item.count} />
            </Row>
          ) : (
            <Row key={item.key} item={item} aria-label={item.label} title={item.label} className={tileOff}>
              {item.icon}
              <Badge n={item.count} corner />
            </Row>
          ),
        )}
      </div>
      <div className="hidden flex-col gap-1 lg:flex">
        {/* A heading over each group (an item's group), or the menu's label when it has none. */}
        {items[0]?.group ? null : <MenuHead title={label} sub={sub} />}
        {items.map((item, i) => (
          <React.Fragment key={item.key}>
            {item.group && item.group !== items[i - 1]?.group ? <span className={cn(heading, i > 0 && "mt-4")}>{item.group}</span> : null}
            <Row
              item={item}
              aria-current={item.key === current ? "page" : undefined}
              className={cn(
                // A row is a card (esign's): the icon on a soft tile, the name, a count; the open one ringed in ink.
                "flex min-h-[60px] items-center gap-3 rounded-[var(--r-card)] border bg-surface px-3 text-[length:var(--t-14)] font-bold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                "[&>svg]:box-content [&>svg]:size-4 [&>svg]:shrink-0 [&>svg]:rounded-[10px] [&>svg]:bg-muted [&>svg]:p-2.5",
                item.key === current ? "border-2 border-foreground px-[11px]" : "border-line hover:bg-muted/60",
              )}
            >
              {item.icon}
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              <Badge n={item.count} />
            </Row>
          </React.Fragment>
        ))}
        {note ? <p className="m-0 mt-4 rounded-xl bg-surface-hover p-3 text-[12.5px] leading-normal text-subtle">{note}</p> : null}
      </div>
    </nav>
  );
}

const heading = "px-1 pb-1 text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-muted-foreground uppercase";

/**
 * A screen with its menu, in three columns on a computer as contract.mn draws it, the frame's whole width.
 * The standard widths, docarys-mn's (focus.css, cl.css): the menu 310px (as the messenger's list, shared/messages-shell), the picked item 340px, the screen
 * between them with 24px margins. Every person's screen is drawn so (./board-shell):
 * the menu down the left, the screen in the middle, and at the right edge the screen's picked item
 * (shared/board-side), or the account at a glance while it picks nothing (./side-default). data-three tells the frame to
 * leave its margins to these columns. Below lg, the menu's tiles over the screen.
 */
export function WithMenu({ menu, children }: { menu: React.ReactNode; children: React.ReactNode }) {
  // Folded or open as the organisation's panel is (shell/layout, the same key): one choice for both. No app rail here.
  const [open, toggle] = useMenuFold();
  return (
    <div
      data-three
      className={cn(
        // Three panels on the ground (esign's): white, 24px corners, 20px between and around them.
        "grid grid-cols-[minmax(0,1fr)] items-start gap-7 lg:gap-5 lg:px-5 lg:pb-5",
        open ? "lg:grid-cols-[310px_minmax(0,1fr)_340px]" : "lg:grid-cols-[72px_minmax(0,1fr)_340px]",
      )}
    >
      <div
        className={cn(
          "min-w-0 lg:sticky lg:top-[72px] lg:flex lg:h-[calc(100dvh-92px)] lg:flex-col lg:overflow-y-auto lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface lg:pt-4",
          open ? "lg:px-4" : "lg:px-0",
        )}
      >
        <Folded.Provider value={!open}>{menu}</Folded.Provider>
        <MenuFoot open={open} toggle={toggle} />
      </div>
      <div className="@container flex min-w-0 flex-col gap-4 lg:min-h-[calc(100dvh-92px)] lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface lg:px-6 lg:pt-4 lg:pb-10">
        {children}
      </div>
      {/* The right column: what the screen picked (portalled in), else the account at a glance (./side-default). */}
      <div className="hidden lg:sticky lg:top-[72px] lg:block lg:h-[calc(100dvh-92px)] lg:overflow-y-auto lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface">
        <div id={BOARD_SIDE} className="peer" />
        <div className="peer-[:not(:empty)]:hidden">
          <SideDefault />
        </div>
      </div>
    </div>
  );
}

/** A left menu's foot, as the organisation's panel has it: the fold, then the platform's name (shell/brand-foot). */
export function MenuFoot({ open, toggle }: { open: boolean; toggle: () => void }) {
  const { t } = useI18n();
  const fold = (shape: string) => (
    <IconButton
      aria-label={t("web.action.fold_panel")}
      aria-expanded={open}
      icon={<PanelLeft />}
      className={cn(shape, "shrink-0 text-subtle hover:bg-background-muted hover:text-foreground [&_svg]:size-4")}
      onClick={toggle}
    />
  );
  return (
    <div className="sticky bottom-0 mt-auto hidden flex-col bg-surface pt-2 pb-4 lg:flex">
      {open ? (
        // The organisation panel's tray (shell/group-mode-switch) without the app rail's segment, a person has no rail: their menus
        // have no groups to fold, so their modes stand as when a menu fits; the fold is its last segment.
        <GroupModeSwitch mode="open" onChange={() => undefined} fits extra={fold("size-full rounded-[8px]")} />
      ) : (
        <div className="flex h-9 items-center justify-center">{fold("size-9 rounded-[10px]")}</div>
      )}
    </div>
  );
}

/** The tiles' row (contract.mn's): one grey tray; the open one a soft pill with its name, the rest white icons. */
export const tray =
  "flex shrink-0 items-center gap-1 rounded-[16px] border border-line bg-[color-mix(in_srgb,var(--foreground)_7%,var(--background))] p-[3px]";
export const tileOn =
  "flex h-11 shrink-0 items-center gap-2 rounded-[12px] border border-[color-mix(in_srgb,var(--board)_35%,var(--color-surface))] bg-[color-mix(in_srgb,var(--board)_12%,var(--color-surface))] px-4 text-[14.5px] font-bold text-[color-mix(in_srgb,var(--board)_70%,var(--foreground))] shadow-sm [&>svg]:size-[18px]";
export const tileOff =
  "relative grid size-11 shrink-0 place-items-center rounded-[12px] bg-surface text-foreground shadow-sm hover:bg-surface/80 [&>svg]:size-[18px]";
