"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The prototype's person sheet: the face and name, a card of facts, and the
// actions under it. The console's operators and users both open one.

import type { ReactNode } from "react";

import { cn } from "@gerege-systems/ui";
import { PhoneSheet } from "@/shared/phone-ui";

export type PersonFact = { label: string; value: ReactNode; good?: boolean };

export function PersonSheet({
  open,
  onOpenChange,
  name,
  sub,
  initials,
  online,
  facts,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  sub?: string;
  initials: string;
  online?: boolean;
  facts: PersonFact[];
  children?: ReactNode;
}) {
  return (
    <PhoneSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        <span className="flex items-center gap-3.5 pb-1">
          <span
            aria-hidden
            className={cn(
              "relative grid size-[60px] shrink-0 place-items-center rounded-[30%] border text-xl font-extrabold",
              online ? "border-accent/25 bg-accent-soft text-accent-subtle-foreground" : "border-line bg-background-muted text-muted",
            )}
          >
            {initials}
            <span
              className={cn(
                "absolute -right-0.5 -bottom-0.5 size-[13px] rounded-full border-2 border-surface",
                online ? "bg-success" : "bg-line-strong",
              )}
            />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate text-lg font-extrabold text-foreground">{name}</span>
            {sub ? <span className="truncate text-[13px] font-normal text-subtle">{sub}</span> : null}
          </span>
        </span>
      }
    >
      <div className="flex flex-col gap-4 pt-1">
        <dl className="m-0 overflow-hidden rounded-2xl border border-line bg-background">
          {facts.map((fact) => (
            <div
              key={fact.label}
              className="flex min-h-[46px] items-center justify-between gap-3 border-b border-line px-3.5 text-[13px] last:border-b-0"
            >
              <dt className="text-subtle">{fact.label}</dt>
              <dd className={cn("m-0 text-end font-bold", fact.good ? "tone-teal text-[var(--tone-ink)]" : "text-foreground")}>
                {fact.value}
              </dd>
            </div>
          ))}
        </dl>
        {children}
      </div>
    </PhoneSheet>
  );
}

/** The sheet's buttons: the main one blue, a second one grey, a danger one outlined red. */
export const sheetButton = {
  main: "flex h-12 items-center justify-center rounded-[14px] bg-accent px-3 text-sm font-bold text-on-accent",
  plain: "flex h-12 items-center justify-center rounded-[14px] bg-background-muted px-3 text-sm font-bold text-foreground",
  danger: "flex h-12 items-center justify-center rounded-[14px] border border-danger-border bg-surface px-3 text-sm font-bold text-danger",
};
