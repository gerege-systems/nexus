"use client";

/**
 * A settings screen's menu: a list down the left from lg up; below that, one row of tiles — the
 * part that is open as a pill with its name, the others as icons (the layout of contract.mn's
 * phone bar).
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";
import { BOARD_SIDE } from "@/shared/board-side";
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
        "grid h-[20px] min-w-[20px] place-items-center rounded-full bg-[var(--board)] px-1.5 text-[11px] font-bold text-on-accent",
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

export function SideMenu({
  label,
  sub,
  note,
  items,
  current,
}: {
  label: string;
  /** The line under its name, as a screen's under its title. */
  sub?: string;
  note?: string;
  items: SideItem[];
  current: string;
}) {
  return (
    <nav aria-label={label} data-board-menu className="flex flex-col gap-1">
      <div className={cn(tray, "self-start overflow-x-auto lg:hidden")}>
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
                "flex h-[52px] items-center gap-3 rounded-[10px] px-3 text-[14.5px] [&>svg]:size-4",
                item.key === current
                  ? "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] font-bold text-foreground"
                  : "font-semibold text-foreground/80 hover:bg-surface-hover",
              )}
            >
              {item.icon}
              {item.label}
              <Badge n={item.count} />
            </Row>
          </React.Fragment>
        ))}
        {note ? <p className="m-0 mt-4 rounded-xl bg-surface-hover p-3 text-[12.5px] leading-normal text-subtle">{note}</p> : null}
      </div>
    </nav>
  );
}

const heading = "px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase";
/** A menu's or a panel's own name over it, as a screen's title (type-sizes.css h1): the chosen title size, heavy, in the accent. */
export const menuTitle = "text-[length:var(--fs-title)] leading-[1.15] font-extrabold tracking-[-0.02em] text-accent";

/** A column's head as a screen's: its name, and under it a description's line, the same margins as the screen beside it. */
export function MenuHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5 px-3 pb-4">
      <span className={menuTitle}>{title}</span>
      {sub ? <span className="text-[length:var(--fs-desc)] text-subtle">{sub}</span> : null}
    </div>
  );
}

/**
 * A screen with its menu, in three columns on a computer as contract.mn draws it, the frame's whole width.
 * The standard widths, docarys-mn's (focus.css, cl.css): the menu 310px (as the messenger's list, shared/messages-shell), the picked item 340px, the screen
 * between them with 24px margins. Every person's screen is drawn so (./board-shell):
 * the menu down the left, the screen in the middle, and at the right edge the screen's picked item
 * (shared/board-side), or the account at a glance while it picks nothing (./side-default). data-three tells the frame to
 * leave its margins to these columns. Below lg, the menu's tiles over the screen.
 */
export function WithMenu({ menu, children }: { menu: React.ReactNode; children: React.ReactNode }) {
  return (
    <div data-three className="grid items-start gap-7 lg:grid-cols-[310px_minmax(0,1fr)_340px] lg:gap-0">
      <div className="lg:sticky lg:top-[72px] lg:h-[calc(100dvh-72px)] lg:overflow-y-auto lg:border-e lg:border-line lg:bg-surface lg:px-3 lg:py-6">
        {menu}
      </div>
      <div className="flex min-w-0 flex-col gap-4 lg:min-h-[calc(100dvh-72px)] lg:px-6 lg:pt-6 lg:pb-10">{children}</div>
      {/* The right column: what the screen picked (portalled in), else the account at a glance (./side-default). */}
      <div className="hidden lg:sticky lg:top-[72px] lg:block lg:h-[calc(100dvh-72px)] lg:overflow-y-auto lg:border-s lg:border-line lg:bg-surface">
        <div id={BOARD_SIDE} className="peer" />
        <div className="peer-[:not(:empty)]:hidden">
          <SideDefault />
        </div>
      </div>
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
