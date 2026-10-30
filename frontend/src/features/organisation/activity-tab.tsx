"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisation dashboard's Үйл явдал tab (app/(organisation)/organisation/dashboard).

import React, { useMemo, useState } from "react";
import { Search, ShieldCheck } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { auditAction, auditTarget } from "@/features/console/audit-action";
import { Row } from "@/features/organisation/activity-row";
import { WithNotifications } from "@/features/organisation/with-notifications";
import { dayKey, formatDay, weekdayOf } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { activityKind, type ActivityKind } from "@/shared/org-profile";
import { api } from "@/shell/api";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
type Entry = Dashboard["activity"][number];

export function Locked() {
  const { t } = useI18n();
  return (
    <div className="org-locked flex flex-1 flex-col items-center justify-center gap-2.5 px-6 py-9 text-center">
      <span
        aria-hidden
        className="tone-violet grid size-[52px] place-items-center rounded-2xl bg-[var(--tone-soft)] text-[var(--tone-ink)] [&>svg]:size-5.5"
      >
        <ShieldCheck />
      </span>
      <b className="text-sm text-foreground">{t("core.dashboard.locked_t")}</b>
      <p className="max-w-[420px] text-sm leading-[1.55] text-subtle">{t("core.dashboard.locked_d")}</p>
    </div>
  );
}

export const KINDS: ActivityKind[] = ["app", "members", "access", "profile", "auth"];
/** The trail beside the person's notifications, as the home draws its own activity tab. */
export function ActivityTab({ data }: { data: Dashboard }) {
  return (
    <WithNotifications>
      <Trail data={data} />
    </WithNotifications>
  );
}

/** The trail: chips by kind with their counts, a search, the days, and each row's details on a click. */
function Trail({ data }: { data: Dashboard }) {
  const { t, locale } = useI18n();
  const [kind, setKind] = useState<ActivityKind | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const counts = useMemo(() => {
    const found: Partial<Record<ActivityKind, number>> = {};
    for (const entry of data.activity) found[activityKind(entry.action)] = (found[activityKind(entry.action)] ?? 0) + 1;
    return found;
  }, [data.activity]);

  const days = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const shown = data.activity.filter(
      (entry) =>
        (kind === "all" || activityKind(entry.action) === kind) &&
        (!needle ||
          [auditAction(entry.action, t), auditTarget(entry, t), entry.user, entry.action].some((v) => v?.toLowerCase().includes(needle))),
    );
    const groups: { day: string; at: string; entries: Entry[] }[] = [];
    for (const entry of shown) {
      const day = dayKey(entry.created_at);
      if (groups.at(-1)?.day === day) groups.at(-1)!.entries.push(entry);
      else groups.push({ day, at: entry.created_at, entries: [entry] });
    }
    return { groups, count: shown.length };
  }, [data.activity, kind, query, t]);

  if (!data.can_read_activity) {
    return (
      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <Locked />
      </section>
    );
  }

  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 864e5));
  const weekday = (at: string) => weekdayOf(at, locale);
  const chip = (value: ActivityKind | "all", label: string, n: number) => {
    const on = kind === value;
    return (
      <button
        key={value}
        type="button"
        onClick={() => setKind(value)}
        aria-pressed={on}
        className={cn(
          "motion-press flex h-9 shrink-0 items-center gap-2 rounded-full ps-4 pe-1.5 text-sm",
          on ? "bg-accent-soft font-bold text-accent-subtle-foreground" : "font-semibold text-muted hover:text-foreground",
        )}
      >
        {label}
        <span
          className={cn(
            "grid h-6 min-w-[26px] place-items-center rounded-full px-[7px] font-mono text-xs font-bold",
            on ? "bg-surface text-accent-subtle-foreground" : "bg-background-muted text-subtle",
          )}
        >
          {n}
        </span>
      </button>
    );
  };

  return (
    <div className="space-y-[18px]">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="flex max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 [scrollbar-width:none]">
          {chip("all", t("core.dashboard.kind.all"), data.activity.length)}
          {KINDS.filter((k) => counts[k]).map((k) => chip(k, t(`core.dashboard.kind.${k}`), counts[k] ?? 0))}
        </div>
        <label className="ms-auto flex h-[46px] w-[300px] items-center gap-2.5 rounded-full border border-line bg-surface px-4 text-sm max-sm:w-full">
          <Search className="org-faint size-4 shrink-0" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("core.dashboard.search")}
            aria-label={t("core.dashboard.search")}
            className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-[#8a93b0]"
          />
        </label>
      </div>

      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        {days.groups.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-subtle">
            {data.activity.length ? t("core.dashboard.no_match") : t("core.dashboard.no_activity")}
          </p>
        ) : (
          days.groups.map((group, index) => (
            <div key={group.day}>
              <div
                className={cn("flex items-center justify-between bg-background-subtle px-5 py-2.5", index > 0 && "border-t border-line")}
              >
                <span className="flex items-baseline gap-2.5">
                  <b className="text-sm text-foreground">
                    {group.day === today
                      ? t("core.dashboard.today")
                      : group.day === yesterday
                        ? t("core.dashboard.yesterday")
                        : formatDay(group.at)}
                  </b>
                  <span className="org-faint text-xs">{t("core.dashboard.n_actions", { n: group.entries.length })}</span>
                </span>
                <span className="org-faint font-mono text-xs font-semibold max-sm:hidden">
                  {group.day.slice(5).replace("-", ".")} · {weekday(group.at)}
                </span>
              </div>
              {group.entries.map((entry) => (
                <Row key={entry.id} entry={entry} open={open === entry.id} onToggle={() => setOpen(open === entry.id ? null : entry.id)} />
              ))}
            </div>
          ))
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-subtle">
          <span>{t("core.dashboard.showing", { total: data.activity.length, n: days.count })}</span>
        </div>
      </section>
    </div>
  );
}
