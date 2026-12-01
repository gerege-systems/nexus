"use client";

/**
 * The board's report kit: the layout of a report screen, with no data of its own. A head with a
 * period switch and an action, a row of figures, panels with a title and an empty state, a
 * month-by-month bar chart, and a closing summary with a download. The core's «Тойм»
 * (./overview.tsx) is built from it; a distribution builds its own report screens the same way.
 */

import React from "react";
import { Download } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { saveBlob } from "@/shell/save-blob";
import { card } from "./board-kit";

export function ReportHead<S extends string>({
  title,
  sub,
  spans,
  span,
  onSpan,
  action,
}: {
  title: string;
  sub?: React.ReactNode;
  spans?: readonly (readonly [S, string])[];
  span?: S;
  onSpan?: (span: S) => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="mr-auto flex min-w-0 flex-col gap-2">
        <h1 className="m-0 text-[26px] font-extrabold tracking-[-0.02em]">{title}</h1>
        {sub ? <span className="text-[13.5px] text-subtle">{sub}</span> : null}
      </div>
      {spans ? (
        <div role="group" className="flex gap-0.5 rounded-xl bg-surface-hover p-1">
          {spans.map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={span === key}
              onClick={() => onSpan?.(key)}
              className={cn(
                "h-[44px] rounded-[9px] px-3 text-[13.5px] font-semibold",
                span === key ? "bg-surface font-extrabold text-foreground shadow-sm" : "text-foreground/80",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {action}
    </div>
  );
}

/** The primary action beside a head or in a summary: a download, as a rule. */
export function ReportButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-[52px] items-center gap-2 rounded-[10px] bg-[var(--board)] px-4 text-[13.5px] font-extrabold text-on-accent disabled:opacity-60"
    >
      <Download aria-hidden className="size-4" />
      {children}
    </button>
  );
}

export function Kpis({ children }: { children: React.ReactNode }) {
  return <section className="grid grid-cols-2 gap-3.5 md:grid-cols-4">{children}</section>;
}

/** One figure: null while it loads. A delta is the change from the period before. */
export function Kpi({
  label,
  value,
  delta,
  note,
}: {
  label: string;
  value: React.ReactNode | null;
  delta?: number;
  note?: React.ReactNode;
}) {
  return (
    <div className={cn(card, "flex flex-col gap-2 px-[22px] py-5")}>
      <span className="text-[13.5px] font-bold">{label}</span>
      <b
        className={cn(
          "flex items-baseline gap-2 font-extrabold",
          // A word, not a figure: smaller, so «Тохируулаагүй» stays inside its tile.
          typeof value === "string" && value.length > 6 ? "text-xl" : "text-[28px]",
        )}
      >
        {value ?? "…"}
        {delta ? (
          <em className={cn("text-[13px] font-bold not-italic", delta > 0 ? "text-success" : "text-danger")}>
            {delta > 0 ? "↑" : "↓"} {Math.abs(delta)}
          </em>
        ) : null}
      </b>
      {note ? <small className="text-[12.5px] text-subtle">{note}</small> : null}
    </div>
  );
}

export function Panels({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{children}</div>;
}

/** A panel: a title, what stands beside it (a note or a link), and its rows — or `empty` when it has none. */
export function Panel({
  title,
  note,
  empty,
  children,
}: {
  title: string;
  note?: React.ReactNode;
  empty?: string;
  children?: React.ReactNode;
}) {
  const none = React.Children.toArray(children).length === 0;
  return (
    <section className={cn(card, "flex min-w-0 flex-col px-[22px] py-5")}>
      <div className="flex items-center justify-between gap-3 border-b border-line pb-3.5">
        <h2 className="m-0 text-base font-extrabold">{title}</h2>
        {note ? <span className="text-[12.5px] text-subtle">{note}</span> : null}
      </div>
      {none && empty ? <p className="m-0 py-6 text-center text-[13.5px] text-subtle">{empty}</p> : children}
    </section>
  );
}

/** One row of a panel: a mark on the left, a title over a line, and what stands at the end. */
export function PanelRow({
  mark,
  title,
  line,
  end,
}: {
  mark?: React.ReactNode;
  title: React.ReactNode;
  line?: React.ReactNode;
  end?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
      {mark}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-sm">{title}</b>
        {line ? <small className="truncate text-[12.5px] text-subtle">{line}</small> : null}
      </span>
      {end}
    </div>
  );
}

/** The first of the calendar month `back` months before this one. */
export const monthStart = (back: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth() - back, 1);
};

/** Counts per month, oldest first and this month last, as bars labelled by the month. */
export function MonthBars({ counts, label }: { counts: number[]; label: (month: Date) => string }) {
  const top = Math.max(1, ...counts);
  return (
    <div className="flex min-h-[170px] flex-1 items-end justify-around gap-3 pt-5">
      {counts.map((n, i) => {
        const month = monthStart(counts.length - 1 - i);
        return (
          <span key={i} title={String(n)} className="flex flex-col items-center gap-2">
            <i className="block w-[30px] rounded-t-[3px] bg-[var(--board)]" style={{ height: `${Math.max(3, (n / top) * 120)}px` }} />
            <small className="text-[12px] text-subtle">{label(month)}</small>
          </span>
        );
      })}
    </div>
  );
}

/** The closing line: what a whole period comes to, and the file it can be taken away as. */
export function Summary({ icon, title, text, action }: { icon: React.ReactNode; title: string; text: string; action?: React.ReactNode }) {
  return (
    <section className="flex flex-wrap items-center gap-4 rounded-[18px] border border-[color-mix(in_srgb,var(--board)_25%,transparent)] bg-[color-mix(in_srgb,var(--board)_12%,transparent)] px-[22px] py-[18px]">
      <span className="grid size-10 place-items-center rounded-xl bg-surface text-[var(--board)] [&>svg]:size-[18px]">{icon}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[15px]">{title}</b>
        <small className="text-[13px] text-subtle">{text}</small>
      </span>
      {action}
    </section>
  );
}

/**
 * Saves rows as a CSV a spreadsheet opens in Mongolian: a BOM, quoted cells, and a cell that
 * starts with = + - @ prefixed so it is read as text rather than run.
 *
 * Rejects when an app's shell cannot take or write the file (saveBlob); the caller says so.
 */
export function saveCsv(file: string, rows: (string | number)[][]): Promise<void> {
  const cell = (v: string | number) => {
    const s = String(v ?? "");
    return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  };
  return saveBlob(new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }), file);
}
