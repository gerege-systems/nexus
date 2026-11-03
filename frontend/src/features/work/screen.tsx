"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { cn } from "@gerege-systems/ui";

/** What every «Work» screen draws with: one width, one header, the same buttons and fields. */
export const ui = {
  card: "rounded-[14px] border border-line bg-surface",
  row: "flex flex-wrap items-center gap-3 border-t border-line px-[18px] py-3 first:border-t-0 min-h-[60px]",
  btn: "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] border border-line bg-surface px-4 text-sm font-semibold whitespace-nowrap text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4",
  primary:
    "inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-semibold whitespace-nowrap text-on-accent outline-none hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-4",
  small:
    "inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-[8px] border border-line bg-surface px-3 text-[13px] font-semibold whitespace-nowrap text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 [&_svg]:size-3.5",
  ghost:
    "inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-[8px] px-2.5 text-[13px] font-semibold text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5",
  input:
    "h-11 w-full rounded-[10px] border border-line bg-surface px-3.5 text-sm text-foreground outline-none placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-ring",
  textarea:
    "w-full resize-y rounded-[10px] border border-line bg-surface px-3.5 py-3 text-sm leading-relaxed text-foreground outline-none placeholder:text-subtle focus-visible:ring-2 focus-visible:ring-ring",
  label: "text-sm font-semibold text-foreground",
  form: "flex flex-col gap-3 rounded-[14px] border border-accent-soft bg-background-muted p-[18px]",
  chip: (on: boolean) =>
    cn(
      "inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "border-foreground bg-foreground text-background" : "border-line bg-surface text-foreground hover:bg-background-muted",
    ),
  icon: "grid size-9 shrink-0 place-items-center rounded-[10px] bg-accent-soft font-bold text-accent [&_svg]:size-4",
};

/** A switch, drawn as one: role="switch" on a real button. */
export function Switch({ on, onChange, label }: { on: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={cn(
        "inline-flex h-7 w-[46px] shrink-0 rounded-full p-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
        on ? "bg-success-solid" : "bg-line-strong",
      )}
    >
      <span aria-hidden className={cn("size-[22px] rounded-full bg-surface shadow-sm transition-transform", on && "translate-x-[18px]")} />
    </button>
  );
}

/** A «Work» screen: its heading, what it is for, its one action, and the rest. */
export function WorkScreen({
  title,
  lede,
  action,
  children,
}: {
  title: string;
  lede?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-[1000px] flex-col gap-5 pt-6 pb-10">
      <header className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="m-0 text-2xl font-semibold tracking-[-0.01em] text-balance text-foreground">{title}</h1>
          {lede && <p className="m-0 mt-1 text-sm text-subtle">{lede}</p>}
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}

/** A short failure line under what failed. */
export function Failure({ text }: { text: string }) {
  return text ? (
    <p role="alert" className="m-0 text-sm text-danger">
      {text}
    </p>
  ) : null;
}
