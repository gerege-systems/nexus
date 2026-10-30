"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { ReactNode } from "react";
import Link from "next/link";
import { Button, Card, cn } from "@gerege-systems/ui";
import { appear } from "@/features/landing/motion/appear";
import { toneAt, type Tone } from "@/shell/tones";

/**
 * The overview vocabulary: the pieces a «financial overview» shaped screen is
 * built from — a round icon chip beside a card's title, a row of pill verbs
 * with the first one filled, a stat card that arrives in its turn.
 *
 * They started life inside the wallet (src/features/bank) and moved here when
 * the person's home (/account/dashboard) took the same layout: the home draws the
 * wallet's own cards when the wallet is installed and its own account cards
 * when it is not, and the two must not look like two products. Anything
 * money-specific (amounts, change badges, the report stack) stays in the
 * wallet.
 */

/** The round icon a card's title sits beside: quiet, the accent, or filled in one of the tones (src/shell/tones.ts). */
export function IconChip({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "accent" | Tone }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-full [&>svg]:size-4",
        tone === "accent" ? "bg-accent-soft text-accent" : tone === "muted" ? "bg-surface-2 text-muted" : `tone-chip tone-${tone}`,
      )}
    >
      {children}
    </span>
  );
}

// Pills whatever the theme's radius: the reference draws a card's verbs as
// pills, and they are the screen's one row of verbs. Under `sm` they stand
// icon-over-label, three abreast, the way a phone wallet's do.
const PILL =
  "motion-press h-11 w-full rounded-full! max-sm:rounded-2xl! max-sm:h-auto max-sm:flex-col max-sm:gap-1 max-sm:px-1 max-sm:py-2.5 max-sm:text-xs";

/**
 * One of a card's verbs: filled for the first, quiet for the rest. A link when
 * it has an `href` (it goes somewhere), a button when it has an `onClick` (it
 * opens something here).
 */
export function PillAction({
  primary,
  icon,
  onClick,
  href,
  children,
}: {
  primary?: boolean;
  icon: ReactNode;
  onClick?: () => void;
  href?: string;
  children: ReactNode;
}) {
  const variant = primary ? "primary" : "secondary";
  if (href) {
    return (
      <Button asChild variant={variant} className={PILL}>
        <Link href={href}>
          <span aria-hidden className="inline-flex [&>svg]:size-4">
            {icon}
          </span>
          <span className="truncate">{children}</span>
        </Link>
      </Button>
    );
  }
  return (
    <Button variant={variant} onClick={onClick} leadingIcon={icon} className={PILL}>
      {children}
    </Button>
  );
}

/**
 * A small card with a title beside its icon chip, a figure, and a line under
 * it — the reference's Income / Expenses / Net cards, and the home's account
 * cards in the same slots. `index` is its turn in the staggered appear.
 *
 * Each card is in a tone (src/shell/tones.ts): the one it names, or its place in
 * the row's order — blue, teal, violet, amber, sky — so a row of figures is
 * as varied as the landing's and no two neighbours share a colour.
 */
export function StatCard({
  index,
  icon,
  label,
  value,
  footer,
  className,
  tone,
}: {
  tone?: Tone;
  index: number;
  icon: ReactNode;
  label: ReactNode;
  value: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const anim = appear(index);
  const t = tone ?? toneAt(index);
  return (
    <Card padding="lg" className={cn("tone-card flex flex-col gap-4", `tone-${t}`, anim.className, className)} style={anim.style}>
      <div className="flex items-center gap-3">
        <IconChip tone={t}>{icon}</IconChip>
        <h3 className="text-sm font-medium text-foreground">{label}</h3>
      </div>
      <p className="tabular tone-ink truncate text-2xl font-extrabold tracking-tight">{value}</p>
      {footer}
    </Card>
  );
}

/** A card's titled head: a quiet icon, the title, and room for an action on the right. */
export function CardHead({ icon, title, extra, action }: { icon: ReactNode; title: ReactNode; extra?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <span aria-hidden className="text-accent [&>svg]:size-4">
          {icon}
        </span>
        <h2 className="truncate text-sm font-semibold text-foreground">{title}</h2>
        {extra}
      </div>
      {action}
    </div>
  );
}
