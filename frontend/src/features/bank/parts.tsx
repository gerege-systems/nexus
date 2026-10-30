"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Badge, IconButton, toast } from "@gerege-systems/ui";
import { Copy, TrendingDown, TrendingUp, Minus } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { AccountStatus } from "@/features/bank/api";
import { formatPercent } from "./format";

// The round icon a card's title sits beside; shared with every overview screen.
export { IconChip } from "@/features/overview/parts";

/**
 * `+12.4% vs last month`. Whether up is good is the caller's to say — more
 * income is, more spending is not — so the colour follows `goodWhenUp`, and
 * the arrow follows the number.
 */
export function ChangeBadge({ value, label, goodWhenUp = true }: { value: number | null; label: string; goodWhenUp?: boolean }) {
  if (value === null) return null;
  const flat = Math.abs(value) < 0.05;
  const up = value > 0;
  const tone = flat ? "neutral" : up === goodWhenUp ? "success" : "danger";
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown;
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-muted">
      <Badge variant="subtle" tone={tone} icon={<Icon className="size-3" aria-hidden />} className="tabular">
        {formatPercent(value)}
      </Badge>
      <span>{label}</span>
    </span>
  );
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  const { t } = useI18n();
  const tone = status === "active" ? "success" : status === "frozen" ? "warning" : "neutral";
  return (
    <Badge variant="subtle" tone={tone} dot>
      {t(`bank.status.${status}`)}
    </Badge>
  );
}

/** Copies `value` and says so. The label names *what* is copied, for a screen reader. */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const { t } = useI18n();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast({ variant: "success", title: t("bank.message.copied") });
    } catch {
      toast({ variant: "danger", title: t("bank.message.copy_failed") });
    }
  }
  return <IconButton variant="ghost" size="sm" aria-label={label} icon={<Copy aria-hidden />} onClick={() => void copy()} />;
}
