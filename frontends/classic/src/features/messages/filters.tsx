"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The messenger's filters, «Төлөв» and «Төрөл»: on a computer as the left menu's own groups under its rows
// (shared/board-side MENU_FILTERS), or the messenger's own first column where the frame has no menu (the person's
// board, from xl); elsewhere the tray of chips over the list.

import { type ReactNode } from "react";
import { createPortal } from "react-dom";

import { cn } from "@gerege-systems/ui";
import type { MessengerFilter } from "@/shared/messages-shell";

export type FilterRow = {
  key: string;
  label: string;
  n?: number;
  on: boolean;
  /** The dot's colour, a token's background utility. */
  tone: string;
  icon?: ReactNode;
  onPick: () => void;
};
export type FilterGroup = { title: string; rows: FilterRow[] };

/** The groups as the menu draws its own: a small heading, then rows with a dot, a name and a count. */
export function FilterGroups({ groups, label, slot }: { groups: FilterGroup[]; label: string; slot?: HTMLElement | null }) {
  const body = (
    <nav aria-label={label} className={cn("flex flex-col", !slot && "px-3 py-2")}>
      {groups.map((g) => (
        <div key={g.title} role="group" aria-label={g.title} className="pt-3">
          <h3 className="org-faint m-0 flex h-8 items-center px-2 text-[11px] font-extrabold tracking-[0.08em] uppercase">{g.title}</h3>
          <ul className="m-0 flex list-none flex-col gap-px p-0">
            {g.rows.map((r) => (
              <li key={r.key}>
                <button
                  type="button"
                  aria-pressed={r.on}
                  onClick={r.onPick}
                  className={cn(
                    "flex h-10 w-full items-center gap-2.5 rounded-[12px] px-2 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    r.on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted hover:bg-background-muted",
                  )}
                >
                  <span aria-hidden className="grid size-6 shrink-0 place-items-center">
                    <i className={cn("size-2 rounded-full", r.tone)} />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{r.label}</span>
                  {r.n ? <small className="pe-1 text-xs font-semibold tabular-nums">{r.n > 99 ? "99+" : r.n}</small> : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  return slot ? createPortal(body, slot) : body;
}

/** Below lg: every row of every group as one tray of chips, the one shown its name, the rest their icon or name. */
export function FilterTray({ groups }: { groups: FilterGroup[] }) {
  return (
    <div className="px-4 pb-2">
      <div className="flex gap-1.5 overflow-x-auto">
        {groups
          .flatMap((g) => g.rows)
          .map((r) => (
            <Chip {...r} key={r.key} />
          ))}
      </div>
    </div>
  );
}

/** A chip: its name and count; the one shown dark (design 5в). */
function Chip({ on, label, n, icon, onPick }: FilterRow) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={n ? `${label} ${n}` : label}
      onClick={onPick}
      className={cn(
        "flex h-11 flex-none items-center gap-1.5 rounded-[22px] border px-3 text-[14px] font-bold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-[18px]",
        on ? "border-foreground bg-foreground text-background" : "border-line bg-surface text-foreground hover:bg-line",
      )}
    >
      {icon}
      {label}
      {n ? (
        <span
          className={cn(
            "grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-xs font-extrabold",
            on ? "bg-background text-foreground" : "bg-background-muted text-foreground",
          )}
        >
          {n > 99 ? "99+" : n}
        </span>
      ) : null}
    </button>
  );
}

/** A distribution's filter as a row: its count is its own hook's, so it is drawn by a component. */
export function useOwnCounts(filters: MessengerFilter[] | undefined): Record<string, number> {
  const counts: Record<string, number> = {};
  // The filters are a distribution's constant list: the same hooks in the same order on every render.
  for (const f of filters ?? []) counts[f.key] = f.useCount?.() ?? 0;
  return counts;
}
