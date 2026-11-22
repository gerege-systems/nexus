"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A detail's row as a settings list draws it: its label, its value (or «+ Бөглөх»), how it is vouched for,
// a chevron. Picked, the detail opens in the panel beside the list (./details-form).

import { BadgeCheck, ChevronRight, Lock } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";

export function SummaryRow({
  label,
  value,
  eid,
  verified,
  unverified,
  sensitive,
  selected,
  onSelect,
}: {
  label: string;
  value: string;
  /** Vouched for by e-ID, rather than proven by a code. */
  eid?: boolean;
  verified?: boolean;
  /** Proven by a code here (phone, e-mail) and not yet: said on the row. */
  unverified?: boolean;
  sensitive?: boolean;
  selected: boolean;
  onSelect: () => void;
}) {
  const { t } = useI18n();
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        aria-current={selected || undefined}
        onClick={onSelect}
        className={cn(
          "flex min-h-11 w-full items-center gap-3 border-s-[3px] px-4 py-2.5 text-start outline-none hover:bg-background-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          selected ? "border-accent bg-accent-soft/50" : "border-transparent",
        )}
      >
        {/* A field's name is not a description: the chosen text size, only its colour muted. */}
        <span className="min-w-0 shrink-0 text-[length:var(--fs-text)] leading-[var(--lh-text)] text-subtle">
          {label}
          {sensitive ? <Lock aria-label={t("details.sensitive")} className="ms-1 inline size-3" /> : null}
        </span>
        <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
          {value ? (
            <b className="truncate text-sm font-semibold text-foreground" title={value}>
              {value.split("\n")[0]}
            </b>
          ) : (
            <span className="rounded-md border border-dashed border-warning-border bg-warning-soft px-2 py-0.5 text-xs font-bold text-warning">
              {t("details.fill")}
            </span>
          )}
          {value && unverified ? (
            <span className="shrink-0 rounded-md bg-warning-soft px-1.5 py-0.5 text-[11px] font-bold text-warning">
              {t("details.unverified")}
            </span>
          ) : null}
          {value && verified ? (
            <span className="flex shrink-0 items-center gap-0.5 text-xs font-bold text-success-text">
              <BadgeCheck aria-hidden className="size-3.5" />
              {eid ? "e-ID" : t("details.verified")}
            </span>
          ) : null}
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
      </button>
    </li>
  );
}
