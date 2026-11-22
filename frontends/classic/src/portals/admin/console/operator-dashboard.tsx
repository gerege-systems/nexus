"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's Хянах самбар in the user dashboard's design: the figures as
// stat cards, then the trail in the home's own activity card
// (portals/me/home/cards). The operator's account — name, password, e-ID — is
// Тохиргоо › Бүртгэл (/cp/config/account), as a person's is theirs.

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, BadgeCheck, Bell, BellOff, Inbox } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { ActivityCard, HomeCardHead } from "@/portals/me/home/cards";
import { dayKey, formatDay, formatMoment, formatTime } from "@/shared/datetime";
import { PhoneEvents } from "@/shared/phone-events";
import { auditAction, auditTarget } from "../../../shared/audit-action";
import { usePhone } from "@/shared/hooks/use-phone";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { ProfileDashboard } from "@/shell/api";
import { useResource } from "@/shared/hooks/use-resource";
import { PageHeader } from "@/shell/page-header";
import { PhoneSubTabs } from "@/shared/phone-ui";
import { cp, type MyActivity, type Overview, type RPApplication } from "./api";

/** The console's answer in the shape the home's activity card reads. */
function asDashboard(data: MyActivity): ProfileDashboard {
  return {
    account: { ...data.account, workspace_kind: "none" },
    last_login_at: data.account.last_login_at,
    eid_linked: data.account.eid_linked,
    actions_last_7_days: data.actions_last_7_days,
    activity: data.activity.map((entry) => ({
      id: entry.id,
      action: entry.action,
      target_type: entry.target_type,
      target_id: entry.target_id,
      details: {},
      created_at: entry.created_at,
      // Who or what the target is, in words (auditTarget reads it); the console names its targets.
      target_name: entry.target_name,
    })),
  } as ProfileDashboard;
}

/** What the operator did lately, under their account on the profile (profile-account says who and the figures). */
export function OperatorOverview({ data, onActivity }: { data: MyActivity; onActivity: () => void }) {
  return <ActivityCard dashboard={asDashboard(data)} error="" onSeeAll={onActivity} />;
}

export function OperatorActivity({ data }: { data: MyActivity }) {
  const { t } = useI18n();
  const phone = usePhone();
  if (phone) {
    const today = dayKey(new Date()),
      yesterday = dayKey(new Date(Date.now() - 864e5));
    return (
      <PhoneEvents
        entries={asDashboard(data).activity}
        title={(entry) => auditAction(entry.action, t)}
        who={(entry) => auditTarget(entry, t) || data.account.name}
        when={(entry) =>
          dayKey(entry.created_at) === today
            ? formatTime(entry.created_at)
            : dayKey(entry.created_at) === yesterday
              ? t("core.dashboard.yesterday")
              : formatDay(entry.created_at)
        }
      />
    );
  }
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <ActivityCard dashboard={asDashboard(data)} error="" full />
      <OperatorNotices />
    </div>
  );
}

/**
 * An operator's notifications: an operator has no inbox of their own (a
 * person's notifications are the workspace's), so what calls for them is the
 * platform's firing alerts (GET /health), in the home's notifications card's
 * shape, each one leading to the alerts screen.
 */
/**
 * The console's Inbox (/cp/inbox), as a person's is, two tabs: «Хүсэлт» — the
 * relying-party applications waiting for an operator's decision (decided on
 * /cp/rp-applications) — and «Мэдэгдэл», the platform's firing alerts.
 */
export function OperatorInbox() {
  const { t } = useI18n();
  const k = (key: string) => t(key as TranslationKey);
  const [tab, setTab] = useState<"requests" | "notifications">("requests");
  const pending = useResource(async () => (await cp.rpApplications("PENDING")).applications, { initial: [] as RPApplication[] });
  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader icon={<Inbox className="size-6 text-accent" aria-hidden />} title={k("cp.section.inbox")} subtitle={k("cp.inbox.sub")} />
      <div className="w-full max-w-sm">
        <PhoneSubTabs
          label={k("cp.section.inbox")}
          items={[
            {
              key: "requests",
              label: t("web.inbox.requests") + (pending.data.length ? ` · ${pending.data.length}` : ""),
              on: tab === "requests",
              onClick: () => setTab("requests"),
            },
            {
              key: "notifications",
              label: t("web.notifications.title"),
              on: tab === "notifications",
              onClick: () => setTab("notifications"),
            },
          ]}
        />
      </div>
      {tab === "notifications" ? (
        <OperatorNotices />
      ) : (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface">
          <HomeCardHead
            tone="violet"
            icon={<BadgeCheck />}
            title={k("cp.section.rp_applications")}
            count={pending.data.length || undefined}
          />
          {pending.data.length === 0 ? (
            <p className="m-0 border-t border-line px-5 py-9 text-center text-sm text-subtle">{k("cp.inbox.no_requests")}</p>
          ) : (
            <ul>
              {pending.data.map((application) => (
                <li key={application.id} className="border-t border-line">
                  <Link href="/cp/rp-applications" className="flex items-start gap-3 px-5 py-3 hover:bg-surface-hover">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="truncate text-sm text-foreground">{application.org_name}</b>
                      <span className="truncate text-xs text-subtle">
                        {[application.user_email, application.purpose].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-xs text-subtle">{formatMoment(application.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function OperatorNotices() {
  const { t } = useI18n();
  const k = (key: string) => t(key as TranslationKey);
  const health = useResource(() => cp.health(), { initial: null as Overview | null });
  const alerts = (health.data?.alerts ?? []).filter((alert) => !alert.silenced);
  return (
    <section className="overflow-hidden rounded-3xl border border-line bg-surface">
      <HomeCardHead tone="blue" icon={<Bell />} title={t("web.notifications.title")} count={alerts.length || undefined} />
      {alerts.length === 0 ? (
        <div className="flex flex-col items-center gap-2 border-t border-line px-5 py-9 text-center">
          <span
            aria-hidden
            className="tone-teal grid size-12 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5"
          >
            <BellOff />
          </span>
          <b className="text-sm text-foreground">{t("home.notifications.none_t")}</b>
        </div>
      ) : (
        <ul>
          {alerts.map((alert) => (
            <li key={alert.name + alert.starts_at} className="border-t border-line">
              <Link href="/cp/ops/alerts" className="flex items-start gap-3 px-5 py-3 hover:bg-surface-hover">
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 grid size-8 shrink-0 place-items-center rounded-[10px] [&>svg]:size-4",
                    alert.severity === "critical" ? "tone-tile tone-red" : "tone-tile tone-amber",
                  )}
                >
                  <AlertTriangle />
                </span>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <b className="truncate text-sm text-foreground">{alert.summary || alert.name}</b>
                  <span className="text-xs text-subtle">
                    {k("cp.section.alerts")} · {formatMoment(alert.starts_at)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
