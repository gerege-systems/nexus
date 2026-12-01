"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A home card's head and the activity card: the person's portal (portals/me/home/cards) and the operator's
// console (portals/admin/console/operator-dashboard) draw them, so they are shared — and the console takes
// nothing of the person's portal with it (docs/CONSOLE_PACKAGE.md).

import React from "react";
import { Activity } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import type { ProfileDashboard } from "@/shared/api/client";
import { ActivityGlyph } from "@/shared/activity-glyph";
import { activitySummary, organisationNames } from "@/shared/activity-summary";
import { auditAction, auditTarget } from "@/shared/audit-action";
import { dayKey, formatDay, formatMoment, formatTime, weekdayOf } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import type { Tone } from "@/shared/tones";

/** How many rows a card on the overview shows before "see all". */
export const OVERVIEW_ROWS = 3;

export function HomeCardHead({
  tone,
  icon,
  title,
  count,
  sub,
  action,
}: {
  tone: Tone;
  icon: React.ReactNode;
  title: string;
  count?: React.ReactNode;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          aria-hidden
          className={cn(
            "grid size-[34px] shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4",
            `tone-${tone}`,
          )}
        >
          {icon}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2.5">
            <h2 className="truncate text-base font-bold text-foreground">{title}</h2>
            {count !== undefined ? (
              <span className="shrink-0 rounded-full bg-background-muted px-2 py-0.5 font-mono text-xs font-semibold text-subtle">
                {count}
              </span>
            ) : null}
          </span>
          {sub ? <span className="truncate text-xs text-subtle">{sub}</span> : null}
        </span>
      </span>
      {action}
    </div>
  );
}

/** The soft "→" pill a card's head offers. */
export function SeeAll({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="motion-press inline-flex h-8 shrink-0 items-center rounded-full bg-accent-soft px-3 text-xs font-bold whitespace-nowrap text-accent-subtle-foreground"
    >
      {children}
    </button>
  );
}

/** A home card's frame. */
export const card = "rounded-3xl border border-line bg-surface";

export function ActivityRow({
  entry,
  when,
  wide,
  names = organisationNames([]),
}: {
  entry: ProfileDashboard["activity"][number];
  when: string;
  wide?: boolean;
  /** An organisation's name by its id, for what an entry carried (the person's portal passes its own). */
  names?: (id: string) => string;
}) {
  const { t } = useI18n();
  // The full trail is wide: what the entry carried fills the middle (shared/activity-summary).
  const summary = wide ? activitySummary(entry.details, names) : "";
  return (
    <li
      className={cn(
        "grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-3.5 border-t border-line px-5 py-3 first:border-t-0",
        wide && "@2xl:grid-cols-[40px_minmax(0,1fr)_minmax(0,1.2fr)_auto]",
      )}
    >
      <ActivityGlyph action={entry.action} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <b className="truncate text-sm text-foreground">{auditAction(entry.action, t)}</b>
        <span className="truncate text-xs text-subtle">{auditTarget(entry, t) || "—"}</span>
      </span>
      {wide ? (
        <span className="truncate text-xs text-subtle @max-2xl:hidden" title={summary}>
          {summary}
        </span>
      ) : null}
      <span className="text-xs font-semibold whitespace-nowrap text-subtle">{when}</span>
    </li>
  );
}

/**
 * What the person did (GET /profile/dashboard's audit rows). On the overview
 * the latest three; on the activity tab all of them, by day.
 */
export function ActivityCard({
  dashboard,
  error,
  full,
  onSeeAll,
  className,
  names,
}: {
  /** An organisation's name by its id (ActivityRow). */
  names?: (id: string) => string;
  dashboard: ProfileDashboard | null;
  error: string;
  full?: boolean;
  onSeeAll?: () => void;
  index?: number;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const rows = dashboard ? (full ? dashboard.activity : dashboard.activity.slice(0, OVERVIEW_ROWS)) : [];
  const days: { key: string; at: string; entries: typeof rows }[] = [];
  for (const entry of rows) {
    const key = dayKey(entry.created_at);
    if (days.at(-1)?.key === key) days.at(-1)!.entries.push(entry);
    else days.push({ key, at: entry.created_at, entries: [entry] });
  }
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  return (
    <section className={cn(card, "overflow-hidden", className)}>
      <HomeCardHead
        tone="red"
        icon={<Activity />}
        title={t("profile.dashboard.recent")}
        count={
          dashboard ? (full ? t("home.activity.week_count", { n: dashboard.actions_last_7_days }) : dashboard.activity.length) : undefined
        }
        action={
          onSeeAll && dashboard && dashboard.activity.length > rows.length ? <SeeAll onClick={onSeeAll}>{t("home.cta.all")}</SeeAll> : null
        }
      />
      {error ? (
        <div className="p-4">
          <Alert variant="danger" live>
            {error}
          </Alert>
        </div>
      ) : !dashboard ? (
        <div className="flex items-center gap-2 p-5 text-sm text-subtle">
          <Spinner size="md" decorative /> {t("base.message.loading")}
        </div>
      ) : rows.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>
      ) : full ? (
        days.map((day) => (
          <div key={day.key}>
            <div className="flex items-center justify-between border-t border-line bg-background-subtle px-5 py-2.5 first:border-t-0">
              <span className="flex items-baseline gap-2.5">
                <b className="text-sm text-foreground">
                  {day.key === today
                    ? t("core.dashboard.today")
                    : day.key === yesterday
                      ? t("core.dashboard.yesterday")
                      : formatDay(day.at)}
                </b>
                <span className="org-faint text-xs">{t("core.dashboard.n_actions", { n: day.entries.length })}</span>
              </span>
              <span className="org-faint font-mono text-xs font-semibold">
                {day.key.slice(5).replace("-", ".")} · {weekdayOf(day.at, locale)}
              </span>
            </div>
            {/* The rows' columns follow the card's width (@container), not the screen's. */}
            <ul className="@container">
              {day.entries.map((entry) => (
                <ActivityRow key={entry.id} entry={entry} when={formatTime(entry.created_at)} wide={full} names={names} />
              ))}
            </ul>
          </div>
        ))
      ) : (
        <ul>
          {rows.map((entry) => (
            <ActivityRow
              key={entry.id}
              entry={entry}
              when={dayKey(entry.created_at) === today ? formatTime(entry.created_at) : formatMoment(entry.created_at)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
