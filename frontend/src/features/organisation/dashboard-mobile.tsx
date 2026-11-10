"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisation's front page on a phone (usePhone), as the 2026-10 mobile
// prototype («Mobile App — нэгдсэн prototype») draws it: the name and a
// sentence, Профайл / Үйл явдал as pills, then on the first the setup as a
// card of four steps, three figures and the week on the brand colour, and on
// the second the trail with its filter (shared/phone-events). The record
// itself is Тохиргоо's on a phone. The same data the board reads
// (app/(organisation)/organisation/dashboard); only the arrangement is the phone's.

import React from "react";
import Link from "next/link";
import { Check } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { auditAction } from "@/features/console/audit-action";
import { formatDay } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { profileCompleteness } from "@/shared/org-profile";
import type { Tone } from "@/shared/tones";
import type { api } from "@/shell/api";
import { PhoneEvents } from "@/shared/phone-events";
import { PhonePageHead, PhoneSubTabs } from "@/shared/phone-ui";
import { Locked } from "./activity-tab";

type Dashboard = Awaited<ReturnType<typeof api.getOrganisationDashboard>>;
type Translate = ReturnType<typeof useI18n>["t"];

export type Step = {
  done: boolean;
  tone: Tone;
  title: TranslationKey;
  text: TranslationKey;
  meta: string;
  cta: string;
  href?: string;
  onClick?: () => void;
};

/** "12 минутын өмнө": how long ago, the way the status line says it. */
export function ago(at: string, t: Translate) {
  const minutes = Math.floor((Date.now() - new Date(at).getTime()) / 60000);
  if (minutes < 1) return t("core.dashboard.ago_now");
  if (minutes < 60) return t("core.dashboard.ago_min", { n: minutes });
  if (minutes < 24 * 60) return t("core.dashboard.ago_hour", { n: Math.floor(minutes / 60) });
  return formatDay(at);
}

/** A link or a button, whichever the target is. */
export function Go({
  href,
  onClick,
  className,
  children,
}: {
  href?: string;
  onClick?: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={className}>
      {children}
    </button>
  );
}

export function OrganisationDashboardMobile({
  data,
  name,
  profile,
  steps,
  settled,
  status,
  isAdmin,
  canAccess,
  tab,
  setTab,
}: {
  data: Dashboard;
  name: string;
  profile: ReturnType<typeof profileCompleteness>;
  steps: Step[];
  settled: boolean;
  status: string;
  isAdmin: boolean;
  canAccess: boolean;
  tab: "overview" | "activity";
  setTab: (tab: "overview" | "activity" | "profile") => void;
}) {
  const { t } = useI18n();
  const figure =
    "flex min-w-0 flex-col gap-1.5 rounded-[20px] border border-[var(--tone-line)] bg-[var(--tone-soft)] p-3.5 text-start text-foreground";
  return (
    <>
      <PhonePageHead title={name} sub={status} />
      <PhoneSubTabs
        label={t("home.tab.label")}
        items={(["overview", "activity"] as const).map((value) => ({
          key: value,
          label: value === "overview" ? t("core.dashboard.overview") : t("home.tab.activity"),
          on: tab === value,
          onClick: () => setTab(value),
        }))}
      />
      {tab === "activity" ? (
        data.can_read_activity ? (
          <PhoneEvents
            entries={data.activity}
            title={(entry) => auditAction(entry.action, t)}
            who={(entry) => entry.user}
            when={(entry) => ago(entry.created_at, t)}
          />
        ) : (
          <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
            <Locked />
          </div>
        )
      ) : (
        <>
          {isAdmin && !settled ? <Setup steps={steps} /> : null}
          <div className="grid grid-cols-3 gap-2.5">
            <Go href={canAccess ? "/settings/access" : undefined} className={cn(figure, "tone-blue")}>
              <b className="tabular text-[28px] leading-none font-extrabold">{data.members}</b>
              <span className="truncate text-xs font-semibold text-muted">{t("core.dashboard.members")}</span>
            </Go>
            <Go href={isAdmin ? "/apps" : undefined} className={cn(figure, "tone-violet")}>
              <b className="tabular text-[28px] leading-none font-extrabold">{data.apps}</b>
              <span className="truncate text-xs font-semibold text-muted">{t("core.dashboard.apps")}</span>
            </Go>
            <Go onClick={() => setTab("profile")} className={cn(figure, profile.filled === profile.total ? "tone-teal" : "tone-amber")}>
              <b className="tabular text-[28px] leading-none font-extrabold">{profile.percent}%</b>
              <span className="truncate text-xs font-semibold text-muted">{t("core.dashboard.profile")}</span>
            </Go>
          </div>
          <section className="flex flex-col gap-2.5 rounded-3xl bg-accent p-5 text-on-accent">
            <b className="text-sm">{t("core.dashboard.week")}</b>
            <span className="flex items-baseline gap-2">
              <b className="tabular text-[44px] leading-none font-extrabold">{data.actions_last_7_days}</b>
              <span className="text-sm font-semibold text-white/85">{t("core.dashboard.unit.actions")}</span>
            </span>
            <button
              type="button"
              onClick={() => setTab("activity")}
              className="h-10 self-start rounded-full bg-white/[0.18] px-3.5 text-[13px] font-bold"
            >
              {t("core.dashboard.cta.activity")}
            </button>
          </section>
        </>
      )}
    </>
  );
}

/** Getting started: the count and the bar, then the four steps as rows, each in its tone. */
function Setup({ steps }: { steps: Step[] }) {
  const { t } = useI18n();
  const done = steps.filter((step) => step.done).length;
  return (
    <section className="tone-blue flex flex-col gap-3 rounded-3xl border border-[var(--tone-line)] bg-surface p-[18px]">
      <span className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold tracking-[0.08em] text-[var(--tone-ink)] uppercase">
          {t("core.dashboard.setup.eyebrow")}
        </span>
        <b className="font-mono text-xs text-[var(--tone-ink)]">
          {done} / {steps.length}
        </b>
      </span>
      <b className="text-[17px] font-bold text-foreground">{t("core.dashboard.setup.title")}</b>
      <span
        role="progressbar"
        aria-label={t("core.dashboard.setup.title")}
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={steps.length}
        className="block h-2 overflow-hidden rounded-full bg-background-muted"
      >
        <span className="block h-full rounded-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
      </span>
      <ol className="m-0 mt-1 flex list-none flex-col gap-2 p-0">
        {steps.map((step, index) => {
          const tone = step.done ? "teal" : step.tone;
          const row = cn(
            "flex min-h-[52px] w-full items-center gap-3 rounded-[14px] border border-[var(--tone-line)] px-3 py-2 text-start text-foreground",
            `tone-${tone}`,
            step.done || tone === "amber" ? "bg-[var(--tone-soft)]" : "bg-surface",
          );
          const body = (
            <>
              <span className="grid size-7 shrink-0 place-items-center rounded-full border border-[var(--tone-line)] bg-surface text-xs font-extrabold text-[var(--tone-ink)]">
                {step.done ? <Check className="size-3.5" strokeWidth={2.6} aria-hidden /> : index + 1}
              </span>
              <span className="min-w-0 flex-1 text-sm font-bold">{t(step.title)}</span>
              <span className="shrink-0 text-xs font-extrabold text-[var(--tone-ink)]">
                {step.done ? t("core.dashboard.setup.done") : step.cta}
              </span>
            </>
          );
          return (
            <li key={step.title}>
              {step.done ? (
                <div className={row}>{body}</div>
              ) : (
                <Go href={step.href} onClick={step.onClick} className={row}>
                  {body}
                </Go>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
