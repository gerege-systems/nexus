"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The messenger's filters (./messenger): on a computer a column of their own left of the list, by state and by
// who it is with, each with its count (docarys-mn's «Чат»); narrower, a tray of chips over the list.

import type { ReactNode } from "react";

import { cn } from "@gerege-systems/ui";
import type { MessengerFilter } from "@/shared/messages-shell";

export type View = "all" | "unread" | "waiting" | "org" | "person" | "staff";

/** The column: each group its heading, each filter a dot, its name and count; the picked one tinted. */
export function FilterPane({
  groups,
  active,
  countOf,
  onPick,
  own,
}: {
  groups: [string, [View, string, string][]][];
  /** The filter shown, or null while a distribution's own (or a mode) is. */
  active: View | null;
  countOf: (v: View) => number;
  onPick: (v: View) => void;
  /** A distribution's own filters, under the core's. */
  own?: ReactNode;
}) {
  return (
    <nav aria-label={groups[0]?.[0]} className="flex flex-col gap-5 px-3 py-6">
      {groups.map(([title, rows]) => (
        <div key={title} className="flex flex-col gap-1">
          <h2 className="m-0 px-3 pb-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase">{title}</h2>
          {rows.map(([v, label, dot]) => (
            <button
              key={v}
              type="button"
              aria-pressed={active === v}
              onClick={() => onPick(v)}
              className={cn(
                "flex h-11 items-center gap-3 rounded-[10px] px-3 text-start text-[14.5px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
                active === v
                  ? "bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] font-bold text-foreground"
                  : "font-semibold text-foreground/80 hover:bg-surface-hover",
              )}
            >
              <i aria-hidden className={cn("size-2 flex-none rounded-full", dot)} />
              <span className="min-w-0 flex-1 truncate">{label}</span>
              <small className="font-mono text-xs text-subtle">{countOf(v)}</small>
            </button>
          ))}
        </div>
      ))}
      {own ? <div className="flex flex-col gap-1">{own}</div> : null}
    </nav>
  );
}

/** A filter in the tray: shown, its icon and name (and count); else its icon alone, the count a badge on it. */
export function Chip({ on, label, n, icon, onClick }: { on: boolean; label: string; n: number; icon?: ReactNode; onClick: () => void }) {
  const named = on || !icon;
  // A phone's chips are words (design 5в): each its name and count, the one shown dark; a computer's the tray's icons.
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={n ? `${label} ${n}` : label}
      title={label}
      onClick={onClick}
      className={cn(
        "relative flex h-9 flex-none items-center justify-center gap-2 rounded-xl text-[14px] font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]",
        "max-md:h-11 max-md:w-auto max-md:gap-1.5 max-md:rounded-[22px] max-md:border max-md:px-3 max-md:font-bold max-md:shadow-none",
        named ? "px-3" : "w-10",
        on
          ? "bg-accent-soft text-accent-subtle-foreground shadow-sm max-md:border-foreground max-md:bg-foreground max-md:text-background"
          : "bg-surface text-foreground hover:bg-line max-md:border-line",
      )}
    >
      <span className="contents max-md:hidden">{icon}</span>
      <span className={named ? undefined : "md:hidden"}>{label}</span>
      {n ? (
        <>
          <span
            className={cn(
              "hidden h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-extrabold max-md:grid",
              on ? "bg-background text-foreground" : "bg-background-muted text-foreground",
            )}
          >
            {n > 99 ? "99+" : n}
          </span>
          {named ? (
            <span className="font-mono text-xs opacity-70 max-md:hidden">{n}</span>
          ) : (
            <span className="absolute -top-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-on-accent max-md:hidden">
              {n > 99 ? "99+" : n}
            </span>
          )}
        </>
      ) : null}
    </button>
  );
}

/** A distribution's filter: its count is its own hook's. */
export function OwnChip({ filter, on, onPick }: { filter: MessengerFilter; on: boolean; onPick: () => void }) {
  return <Chip on={on} label={filter.label} n={filter.useCount?.() ?? 0} icon={filter.icon} onClick={onPick} />;
}
