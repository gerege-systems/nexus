"use client";

/**
 * A settings screen's menu: a list down the left from lg up; below that, one row of tiles — the
 * part that is open as a pill with its name, the others as icons (the layout of contract.mn's
 * phone bar).
 */

import React from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";

/** A row: a link, or with onSelect a button that changes the screen in place (a filter). */
export type SideItem = { key: string; href: string; icon: React.ReactNode; label: string; onSelect?: () => void };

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

export function SideMenu({ label, note, items, current }: { label: string; note: string; items: SideItem[]; current: string }) {
  return (
    <nav aria-label={label} className="flex flex-col gap-1 lg:sticky lg:top-6">
      <div className="flex gap-2 overflow-x-auto pb-1 lg:hidden">
        {items.map((item) =>
          item.key === current ? (
            <Row
              key={item.key}
              item={item}
              aria-current="page"
              className="flex h-[52px] shrink-0 items-center gap-2 rounded-[14px] bg-[var(--board)] px-4 text-[14.5px] font-bold text-on-accent [&>svg]:size-[18px]"
            >
              {item.icon}
              {item.label}
            </Row>
          ) : (
            <Row
              key={item.key}
              item={item}
              aria-label={item.label}
              title={item.label}
              className="grid size-[52px] shrink-0 place-items-center rounded-[14px] border border-line bg-surface text-foreground [&>svg]:size-5"
            >
              {item.icon}
            </Row>
          ),
        )}
      </div>
      <div className="hidden flex-col gap-1 lg:flex">
        <span className="px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase">{label}</span>
        {items.map((item) => (
          <Row
            key={item.key}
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
          </Row>
        ))}
        <p className="m-0 mt-4 rounded-xl bg-surface-hover p-3 text-[12.5px] leading-normal text-subtle">{note}</p>
      </div>
    </nav>
  );
}

/** A screen with its menu: the menu on the left from lg up, above the screen below that. */
export function WithMenu({ menu, children }: { menu: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="grid items-start gap-7 lg:grid-cols-[230px_minmax(0,1fr)]">
      {menu}
      <div className="flex min-w-0 flex-col gap-4">{children}</div>
    </div>
  );
}
