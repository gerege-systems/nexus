"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A detail's row as a settings list draws it: on one line its label and whether it is filled in (or
// verified), and a chevron; pressed, the detail opens in a dialog to read, edit, clear or verify.

import type { ReactNode } from "react";
import { BadgeCheck, ChevronRight, Lock } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle, cn } from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { useI18n } from "@/shared/i18n";

export function SummaryRow({
  label,
  filled,
  verified,
  sensitive,
  open,
  onOpenChange,
  children,
}: {
  label: string;
  filled: boolean;
  verified?: boolean;
  sensitive?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The dialog's body: the value, and what can be done with it. */
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <li className="border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={() => onOpenChange(true)}
        className="flex min-h-12 w-full items-center gap-3 px-5 py-3 text-start outline-none hover:bg-background-subtle focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
          {label}
          {sensitive ? <Lock aria-label={t("details.sensitive")} className="ms-1 inline size-3" /> : null}
        </span>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1 text-[13px]",
            verified ? "font-semibold text-success-text" : filled ? "font-semibold text-foreground" : "text-subtle",
          )}
        >
          {verified ? <BadgeCheck aria-hidden className="size-3.5" /> : null}
          {t(verified ? "details.verified" : filled ? "details.filled" : "details.empty")}
        </span>
        <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle" />
      </button>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent {...keepTypedInput()} className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{label}</DialogTitle>
          </DialogHeader>
          <div className="mt-2 flex flex-col gap-4">{children}</div>
        </DialogContent>
      </Dialog>
    </li>
  );
}
