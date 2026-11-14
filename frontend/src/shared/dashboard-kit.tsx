"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Самбар»'s parts, a person's (features/home/home-board) and an organisation's
// (features/organisation/org-board) alike: a figure, a panel, the months as columns,
// the kinds as shares, and the to-do rows. Data comes from the caller; nothing here asks.

import Link from "next/link";
import { cn } from "@gerege-systems/ui";
import type { Tone } from "@/shared/tones";

export const panel = "rounded-3xl border border-line bg-surface p-5";

export function Figure({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className={cn(panel, "flex flex-col gap-1")}>
      <span className="text-[13px] text-subtle">{label}</span>
      <b className="text-[28px] leading-none font-extrabold tracking-tight text-foreground tabular-nums">{value}</b>
      {sub ? <span className="text-xs text-subtle">{sub}</span> : null}
    </div>
  );
}

export function Panel({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <section className={cn(panel, "flex flex-col gap-4")}>
      <div>
        <h2 className="m-0 text-[16px] font-bold text-foreground">{title}</h2>
        {sub ? <p className="m-0 text-xs text-subtle">{sub}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** Columns, the last (this month) in the accent; each its count above it. */
export function MonthBars({ counts, labels }: { counts: number[]; labels: string[] }) {
  const top = Math.max(1, ...counts);
  return (
    <div className="flex h-[180px] items-end justify-between gap-2">
      {counts.map((n, i) => (
        <span key={labels[i]} className="flex flex-1 flex-col items-center gap-1.5">
          <small className="text-xs font-semibold text-subtle tabular-nums">{n}</small>
          <i
            className={cn("block w-full max-w-10 rounded-t-md", i === counts.length - 1 ? "bg-accent" : "bg-accent-soft")}
            style={{ height: `${Math.max(4, (n / top) * 130)}px` }}
          />
          <small className="text-xs text-subtle">{labels[i]}</small>
        </span>
      ))}
    </div>
  );
}

/** Rows by share: the name, a bar as long as its part of the whole, the count. */
export function Shares({ rows }: { rows: [string, number][] }) {
  const top = Math.max(1, ...rows.map(([, n]) => n));
  return (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      {rows.map(([label, n]) => (
        <li key={label} className="grid grid-cols-[minmax(0,14rem)_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
          <span className="truncate text-foreground">{label}</span>
          <span className="h-2.5 overflow-hidden rounded-full bg-background-muted">
            <i className="block h-full rounded-full bg-accent" style={{ width: `${(n / top) * 100}%` }} />
          </span>
          <b className="text-end tabular-nums">{n}</b>
        </li>
      ))}
    </ul>
  );
}

/** The months' labels for counts oldest first, this month last. */
export function monthLabels(n: number, locale: string, timeZone: string): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - (n - 1 - i));
    return new Intl.DateTimeFormat(locale, { month: "short", timeZone }).format(d);
  });
}

/** Counts by label, the most first, at most `top`. */
export function countBy<T>(items: T[], label: (item: T) => string, top = 6): [string, number][] {
  const seen = new Map<string, number>();
  for (const item of items) seen.set(label(item), (seen.get(label(item)) ?? 0) + 1);
  return [...seen].sort((a, b) => b[1] - a[1]).slice(0, top);
}

export type Todo = { tone: Tone; icon?: React.ReactNode; title: string; action: string; href?: string; onClick?: () => void };

/** What is left to do, a row each with its way to do it; nothing left, nothing drawn. */
export function TodoList({ items }: { items: Todo[] }) {
  if (!items.length) return null;
  const go =
    "inline-flex h-8 shrink-0 items-center rounded-full border border-line px-3.5 text-xs font-semibold text-foreground hover:bg-background-muted";
  return (
    <ul className={cn(panel, "m-0 flex list-none flex-col divide-y divide-line p-0")}>
      {items.map((item) => (
        <li key={item.title} className="flex items-center gap-3 px-5 py-3.5">
          <span
            aria-hidden
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4",
              `tone-${item.tone}`,
            )}
          >
            {item.icon}
          </span>
          <b className="min-w-0 flex-1 truncate text-sm text-foreground">{item.title}</b>
          {item.href ? (
            <Link href={item.href} className={go}>
              {item.action}
            </Link>
          ) : (
            <button type="button" onClick={item.onClick} className={go}>
              {item.action}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}
