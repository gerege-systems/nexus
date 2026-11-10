"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, RelativeTime, Spinner, cn } from "@gerege-systems/ui";
import { Activity, Bell, BellOff, Building2, CheckCheck, LayoutGrid, MonitorSmartphone, RefreshCw } from "lucide-react";
import { api, type MyNotification, type PersonApp, type ProfileDashboard } from "@/shell/api";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { ActivityGlyph } from "@/shared/activity-glyph";
import { activitySummary, organisationNames } from "@/shared/activity-summary";
import { dayKey, formatDay, formatMoment, formatTime, weekdayOf } from "@/shared/datetime";
import { useTenants } from "@/shell/tenant-choices";
import { auditAction, auditTarget } from "@/features/console/audit-action";
import { withScreens } from "@/shared/person-screens";
import type { Tone } from "@/shared/tones";
import type { Profile } from "@/features/profile/types";
import { shownEmail } from "@/shared/shown-email";

/** How many rows a card on the overview shows before "see all". */
export const OVERVIEW_ROWS = 3;

/** The server refuses anything else as a notification link; this is the same rule on the way out (NotificationBell). */
const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");

/**
 * «Шууд шинэчлэгдэнэ»: a quiet dot that says the page keeps itself current
 * (src/features/home/use-live.ts), and the button to do it now. The dot pulses;
 * under reduced motion the library stops it and it simply stays lit.
 */
export function LiveIndicator({ updatedAt, running, onRefresh }: { updatedAt: Date; running: boolean; onRefresh: () => void }) {
  const { t, locale } = useI18n();
  const time = updatedAt.toLocaleTimeString(locale === "mn" ? "en-GB" : locale, { hour: "2-digit", minute: "2-digit" });
  const label = t("home.live.updated", { time });
  return (
    <button
      type="button"
      onClick={onRefresh}
      aria-label={label}
      title={label}
      className="motion-press inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-subtle hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <span aria-hidden className="relative flex size-[7px]">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#0f9e8a] opacity-60" />
        <span className="relative inline-flex size-[7px] rounded-full bg-[#0f9e8a]" />
      </span>
      <span>{t("home.live.label")}</span>
      {running ? <RefreshCw aria-hidden className="size-3.5 animate-spin" /> : null}
    </button>
  );
}

/** A card's head, as the design draws them all: its tone's circle, the title, a count, and where to go. */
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

const card = "rounded-3xl border border-line bg-surface";

/**
 * The top of the home: the account — who, since when,
 * whether e-ID is linked, how well the account is protected — with its four
 * figures as one compact row, each leading to the tab about it. They used to
 * be four large tiles of their own, repeating the cards below them.
 */
export function AccountCards({
  profile,
  dashboard,
  apps,
  onApps,
  onProfile,
  onActivity,
  onLinkEID,
}: {
  profile: Profile;
  dashboard: ProfileDashboard | null;
  apps: readonly PersonApp[] | null;
  onApps: () => void;
  onProfile: () => void;
  onActivity?: () => void;
  /** Starts e-ID linking; without it the button opens the profile. */
  onLinkEID?: () => void;
}) {
  const { t } = useI18n();
  const eid = profile.identities.find((identity) => identity.kind === "eid");
  // How the account is protected: e-ID, a username, a password, a passkey.
  // The passkeys are asked for here alone; a failure counts them as none.
  const [passkeys, setPasskeys] = useState(0);
  useEffect(() => {
    void api
      .passkeys?.()
      .then((r) => setPasskeys(r.passkeys.length))
      .catch(() => {});
  }, []);
  const guards = [!!eid, !!profile.username, !!profile.has_password, passkeys > 0];
  const held = guards.filter(Boolean).length;
  const strength: { tone: Tone; key: TranslationKey } =
    held >= 4
      ? { tone: "teal", key: "home.security.strong" }
      : held >= 2
        ? { tone: "blue", key: "home.security.fair" }
        : { tone: "amber", key: "home.security.weak" };
  const figures: { tone: Tone; icon: React.ReactNode; label: TranslationKey; value: number | string; onClick?: () => void }[] = [
    { tone: "blue", icon: <Building2 />, label: "profile.stat.organisations", value: profile.organisations.length, onClick: onProfile },
    { tone: "violet", icon: <LayoutGrid />, label: "home.stat.apps", value: withScreens(apps).length, onClick: onApps },
    { tone: "teal", icon: <MonitorSmartphone />, label: "profile.stat.sessions", value: profile.active_sessions, onClick: onProfile },
    {
      tone: "red",
      icon: <Activity />,
      label: "profile.dashboard.actions_7d",
      value: dashboard ? dashboard.actions_last_7_days : "—",
      onClick: onActivity,
    },
  ];
  return (
    <section className={cn(card, "flex flex-col gap-4 p-5")}>
      <div className="flex items-center gap-4">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-base font-bold text-foreground">{t("home.account.title")}</h2>
          <span className="truncate text-sm text-subtle">
            {[shownEmail(profile.email), t("home.account.joined", { day: formatDay(profile.created_at) || "—" })]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </span>
        <span
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--tone-soft)] px-2.5 py-1 text-xs font-bold text-[var(--tone-ink)]",
            eid ? "tone-teal" : "tone-blue",
          )}
        >
          <i aria-hidden className={cn("size-1.5 rounded-full", eid ? "bg-[var(--tone-fg)]" : "bg-[#b4bbd0]")} />
          {eid ? t("home.identity.verified") : t("home.identity.unverified")}
        </span>
      </div>
      <div
        className={cn(
          "flex flex-col gap-3 rounded-[18px] border border-[var(--tone-line)] p-4",
          `tone-${strength.tone}`,
          strength.tone === "amber" ? "bg-[#fff8ec] dark:bg-[var(--tone-soft)]" : "bg-[var(--tone-soft)]",
        )}
      >
        <span className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 flex-col gap-0.5">
            <b className="text-sm text-[var(--tone-ink)]">
              {t("home.security.title")} · {t(strength.key)}
            </b>
            <span className="text-xs text-[var(--tone-ink)] opacity-90">
              {held >= 2 ? t("home.security.fair_hint") : t("home.security.weak_hint")}
            </span>
          </span>
          <b className="shrink-0 font-mono text-sm text-[var(--tone-ink)]">
            {held} / {guards.length}
          </b>
        </span>
        <span className="grid grid-cols-4 gap-1.5" role="presentation">
          {guards.map((on, i) => (
            <span key={i} className={cn("h-1.5 rounded-[3px]", on ? "bg-[var(--tone-fg)]" : "bg-[var(--tone-line)]")} />
          ))}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {figures.map((figure) => (
          <button
            key={figure.label}
            type="button"
            onClick={figure.onClick}
            className={cn(
              "motion-press flex items-center gap-2.5 rounded-[14px] border border-[var(--tone-line)] bg-[var(--tone-soft)] px-3 py-2.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-ring",
              `tone-${figure.tone}`,
            )}
          >
            <span
              aria-hidden
              className="grid size-8 shrink-0 place-items-center rounded-[10px] bg-surface text-[var(--tone-fg)] [&>svg]:size-4"
            >
              {figure.icon}
            </span>
            <span className="min-w-0">
              <b className="tabular block text-lg leading-none text-foreground">{figure.value}</b>
              <h3 className="truncate text-[11px] font-normal text-muted">{t(figure.label)}</h3>
            </span>
          </button>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-3">
        {eid ? null : (
          <button
            type="button"
            onClick={onLinkEID ?? onProfile}
            className="motion-press inline-flex h-11 items-center rounded-full bg-[#0b65de] px-5 text-sm font-bold text-white"
          >
            {t("home.identity.link")}
          </button>
        )}
        <button
          type="button"
          onClick={onProfile}
          className="motion-press inline-flex h-11 items-center rounded-full px-4 text-sm font-bold text-accent-subtle-foreground hover:bg-accent-soft"
        >
          {t("home.account.settings")}
        </button>
      </div>
    </section>
  );
}

export function ActivityRow({ entry, when, wide }: { entry: ProfileDashboard["activity"][number]; when: string; wide?: boolean }) {
  const { t } = useI18n();
  // The full trail is wide: what the entry carried fills the middle (shared/activity-summary).
  const { tenants } = useTenants(Boolean(wide));
  const summary = wide ? activitySummary(entry.details, organisationNames(tenants)) : "";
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
}: {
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
                <ActivityRow key={entry.id} entry={entry} when={formatTime(entry.created_at)} wide={full} />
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

/**
 * What modules told the person (nexus.Notify) — the bell's list, laid open.
 * Choosing one marks it read and goes to its link when it has one; the bell
 * in the header catches up on its next poll.
 */
export function NotificationsCard({
  items,
  onItems,
  full,
  onSeeAll,
  className,
  title,
  headless,
}: {
  /** The card's name; «Мэдэгдэл» unless said (the Inbox's «Хүсэлт» tab says its own). */
  title?: string;
  /** No heading: a tab already names it (Мессеж › Мэдэгдэл); marking all read is the bell's. */
  headless?: boolean;
  items: MyNotification[];
  onItems: (update: (items: MyNotification[]) => MyNotification[]) => void;
  full?: boolean;
  onSeeAll?: () => void;
  index?: number;
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const unread = items.filter((item) => !item.read_at).length;
  const rows = full ? items : items.slice(0, OVERVIEW_ROWS);

  const choose = (item: MyNotification) => {
    if (!item.read_at) {
      const at = new Date().toISOString();
      onItems((list) => list.map((n) => (n.id === item.id ? { ...n, read_at: at } : n)));
      api.markNotificationRead(item.id).catch(() => {});
    }
    if (item.link && isSitePath(item.link)) router.push(item.link);
  };

  const readAll = () => {
    const at = new Date().toISOString();
    onItems((list) => list.map((n) => ({ ...n, read_at: n.read_at ?? at })));
    api.markAllNotificationsRead().catch(() => {});
  };

  return (
    <section className={cn(card, "overflow-hidden", className)}>
      {headless ? null : (
        <HomeCardHead
          tone="blue"
          icon={<Bell />}
          title={title ?? t("web.notifications.title")}
          count={unread > 0 ? unread : undefined}
          action={
            <span className="flex items-center gap-1">
              {unread > 0 ? (
                <button
                  type="button"
                  onClick={readAll}
                  aria-label={t("web.notifications.mark_all_read")}
                  title={t("web.notifications.mark_all_read")}
                  className="grid size-8 place-items-center rounded-full text-subtle hover:bg-background-muted hover:text-foreground [&>svg]:size-4"
                >
                  <CheckCheck aria-hidden />
                </button>
              ) : null}
              {onSeeAll && items.length > rows.length ? <SeeAll onClick={onSeeAll}>{t("home.cta.all")}</SeeAll> : null}
            </span>
          }
        />
      )}
      {rows.length === 0 ? (
        <div className="flex flex-col items-center gap-2 px-5 py-9 text-center">
          <span
            aria-hidden
            className="tone-teal grid size-12 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5"
          >
            <BellOff />
          </span>
          <b className="text-sm text-foreground">{t("home.notifications.none_t")}</b>
          <span className="text-xs leading-normal text-subtle">{t("home.notifications.none_d")}</span>
        </div>
      ) : (
        <ul>
          {rows.map((item) => (
            <li key={item.id} className="border-t border-line first:border-t-0">
              <button
                type="button"
                onClick={() => choose(item)}
                className="flex w-full items-start gap-3 px-5 py-3 text-start hover:bg-background-subtle focus-visible:outline-2 focus-visible:-outline-offset-2"
              >
                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.read_at ? "bg-transparent" : "bg-accent")} />
                <span className="min-w-0 flex-1">
                  <span className={cn("block truncate text-sm text-foreground", !item.read_at && "font-bold")}>{item.title}</span>
                  {item.body ? <span className="line-clamp-2 block text-xs text-subtle">{item.body}</span> : null}
                </span>
                <RelativeTime date={item.created_at} className="shrink-0 text-xs text-subtle" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
