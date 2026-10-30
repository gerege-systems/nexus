"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A trail of actions on a phone, as the 2026-10 mobile prototype draws the
// console's and an organisation's «Үйл явдал»: the filter by kind (shared/phone-ui's
// rule — three options or fewer segmented, more in a sheet) and one card of
// rows, each its mark, what happened, its kind as a tag, who, and when.

import { useState } from "react";

import { cn } from "@gerege-systems/ui";
import { ActivityGlyph, toneOf } from "@/shared/activity-glyph";
import { useI18n } from "@/shared/i18n";
import { activityKind, type ActivityKind } from "@/shared/org-profile";
import { PhoneCard, PhoneFilter } from "@/shared/phone-ui";

type Entry = { id: string; action: string; created_at: string };

export function PhoneEvents<E extends Entry>({
  entries,
  title,
  who,
  when,
}: {
  entries: E[];
  /** What happened, in words (features/console/audit-action). */
  title: (entry: E) => string;
  who: (entry: E) => string;
  when: (entry: E) => string;
}) {
  const { t } = useI18n();
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const counts = new Map<ActivityKind, number>();
  for (const entry of entries) counts.set(activityKind(entry.action), (counts.get(activityKind(entry.action)) ?? 0) + 1);
  const options = [
    { key: "all", label: t("core.dashboard.kind.all"), n: entries.length },
    ...[...counts].map(([key, n]) => ({ key, label: t(`core.dashboard.kind.${key}`), n })),
  ];
  const shown = entries.filter((entry) => kind === "all" || activityKind(entry.action) === kind);

  return (
    <>
      {options.length > 2 ? (
        <PhoneFilter
          options={options}
          value={kind}
          onChange={(key) => setKind(key as ActivityKind | "all")}
          summary={t("core.dashboard.n_actions", { n: shown.length })}
        />
      ) : null}
      <PhoneCard>
        {shown.map((entry) => (
          <div key={entry.id} className="flex min-h-16 items-center gap-3 border-b border-line px-4 py-3 last:border-b-0">
            <ActivityGlyph action={entry.action} />
            <span className={cn("flex min-w-0 flex-1 flex-col gap-[3px]", `tone-${toneOf(entry.action)}`)}>
              <b className="truncate text-sm font-bold text-foreground">{title(entry)}</b>
              <span className="flex min-w-0 items-center gap-1.5 text-xs text-subtle">
                <span className="shrink-0 rounded-[10px] bg-[var(--tone-soft)] px-2 py-px font-bold text-[var(--tone-ink)]">
                  {t(`core.dashboard.kind.${activityKind(entry.action)}`)}
                </span>
                <span className="truncate">{who(entry) || "—"}</span>
              </span>
            </span>
            <span className="shrink-0 text-xs font-semibold whitespace-nowrap text-subtle">{when(entry)}</span>
          </div>
        ))}
        {shown.length === 0 ? <p className="m-0 px-4 py-7 text-center text-[13px] text-subtle">{t("web.phone.no_events")}</p> : null}
      </PhoneCard>
    </>
  );
}
