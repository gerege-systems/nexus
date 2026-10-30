"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { RelativeTime, Skeleton, cn } from "@gerege-systems/ui";
import { api, type MyNotification } from "@/shell/api";
import { auditAction, auditTarget } from "@/features/console/audit-action";
import { formatDay, formatTime, weekdayOf } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { holds, withScreens } from "@/shared/person-screens";
import EIDLogin from "@/features/auth/eid-login";
import { initialsOf } from "@/shell/user-menu";
import { useTenants } from "@/shell/tenant-choices";
import { useSheetHost } from "@/shared/motion";
import { PersonApps } from "@/features/profile/person-apps";
import { AskToJoinDialog, FoundOrganisationDialog, RepresentationsCard } from "@/features/profile/organisations-section";
import { LeaveSection } from "@/features/profile/leave-section";
import { CredentialsSection } from "@/features/profile/credentials-section";
import { PasskeysSection } from "@/features/profile/passkeys-section";
import { TwoFactorSection } from "@/features/profile/two-factor-section";
import { ActivityCard, NotificationsCard } from "./cards";
import type { HomeTab, MoneySlots, HomeNav } from "./person-home";
import type { PersonHomeData } from "./use-person-home";

const MiniAppStrip = dynamic(() => import("./mini-app-strip"));
const MyEID = dynamic(() => import("@/app/(account)/account/(home)/eid/page"));

/** The design's card: white, a hairline, 16px corners, 20px in. */
const card = "flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5";
const cardHead = "flex min-h-7 items-center gap-2";
const title = "m-0 text-[15px] font-bold text-foreground";
const count = (accent?: boolean) =>
  cn("rounded-full px-2 py-px text-xs font-semibold", accent ? "bg-accent text-on-accent" : "bg-background-muted text-subtle");
const link = "motion-press ms-auto rounded-md px-1.5 py-1 text-[13px] font-semibold text-accent hover:bg-accent-soft";
const rows = "-mx-5 -mb-5 -mt-1 list-none p-0";
const row = "flex min-h-14 items-center gap-3 border-t border-line px-5 py-3";
const button = (primary?: boolean, small?: boolean) =>
  cn(
    "motion-press inline-flex shrink-0 items-center justify-center rounded-[10px] border font-semibold whitespace-nowrap",
    small ? "h-8 px-3 text-xs" : "h-[38px] px-4 text-[13px]",
    primary
      ? "border-accent bg-accent text-on-accent hover:bg-accent-hover"
      : "border-line-strong bg-surface text-foreground hover:bg-background",
  );
const go = "shrink-0 text-[13px] font-semibold whitespace-nowrap text-accent";
const isSitePath = (path: string) => path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");

/**
 * The person's home in the 2026-10 «багангүй» design (src/shell/theme
 * `dashboard: "v2"`): calm cards, no tab bar. The account — or the wallet's
 * money cards — beside what is left to do; what the person did and what they
 * were told; the organisations, each one click away; the profile's own
 * sections at the foot. The apps are the sidebar's. ?tab=apps|activity|
 * transactions still opens that part on its own, so the shell's links work.
 */
export function PersonHomeV2({ home, money }: { home: PersonHomeData; money?: (nav: HomeNav) => MoneySlots }) {
  const { t, locale } = useI18n();
  const host = useSheetHost();
  const router = useRouter();
  const tab = useSearchParams().get("tab");
  const setTab = (next: HomeTab) =>
    router.replace(next === "overview" || next === "profile" || next === "eid" ? "?" : `?tab=${next}`, { scroll: false });
  const slots = money?.({ openTab: setTab });
  const [linkingEID, setLinkingEID] = useState(false);
  const [passkeys, setPasskeys] = useState(0);
  useEffect(() => {
    void api
      .passkeys?.()
      .then((r) => setPasskeys(r.passkeys.length))
      .catch(() => {});
  }, []);
  const { switchTo, switching } = useTenants(true);
  const [asking, setAsking] = useState(false);
  const [founding, setFounding] = useState(false);

  const profile = home.profile!;
  const apps = withScreens(home.apps);
  const eid = profile.identities.find((identity) => identity.kind === "eid");
  const toProfile = () => document.getElementById("home-profile")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const held = [!!profile.username, !!profile.has_password, !!eid, passkeys > 0].filter(Boolean).length;
  const now = new Date();

  const header = (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="m-0 truncate text-[26px] font-bold tracking-[-0.025em] text-foreground">
          {t("home.view.greeting", { name: profile.name || profile.email })}
        </h1>
        <p className="mt-1 text-sm text-subtle">
          {weekdayOf(now, locale)}, {formatDay(now)}
        </p>
      </div>
      {slots?.header}
    </header>
  );

  // A part opened on its own (?tab=): the header, the way back, and that part.
  const focused =
    tab === "transactions" && slots?.transactions ? (
      slots.transactions
    ) : tab === "activity" ? (
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <ActivityCard dashboard={home.dashboard} error={home.dashboardError} full />
        {home.notifications ? <NotificationsCard items={home.notifications} onItems={home.setNotifications} full /> : null}
      </div>
    ) : tab === "apps" ? (
      <div className="space-y-5">
        {apps.length ? (
          <PersonApps apps={home.apps} />
        ) : (
          <p className={cn(card, "py-12 text-center text-sm text-subtle")}>{t("home.apps.none_full")}</p>
        )}
        {holds(home.apps, "miniapp") ? <MiniAppStrip /> : null}
      </div>
    ) : null;
  if (focused) {
    return (
      <div className="w-full space-y-5" {...host}>
        {header}
        <button type="button" onClick={() => setTab("overview")} className={cn(link, "ms-0")}>
          {t("home.back")}
        </button>
        {focused}
        {slots?.sheets}
      </div>
    );
  }

  const todos: { title: string; text: string; cta: string; onClick: () => void }[] = [
    ...(!eid
      ? [{ title: t("home.identity.link"), text: t("home.v2.todo.eid_d"), cta: t("home.todo.link"), onClick: () => setLinkingEID(true) }]
      : []),
    ...(passkeys === 0
      ? [{ title: t("home.todo.passkey_t"), text: t("home.v2.todo.passkey_d", { n: held }), cta: t("home.todo.add"), onClick: toProfile }]
      : []),
    ...(!profile.has_password
      ? [{ title: t("home.todo.password_t"), text: t("home.todo.password_d"), cta: t("home.todo.add"), onClick: toProfile }]
      : []),
  ];
  const todo = (
    <section className={card} aria-labelledby="home-todo">
      <div className={cardHead}>
        <h2 id="home-todo" className={title}>
          {t("home.todo.title")}
        </h2>
        <span className={count()}>{todos.length}</span>
      </div>
      {todos.length ? (
        <ul className={rows}>
          {todos.map((item, i) => (
            <li key={item.title} className={row}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-sm font-semibold text-foreground">{item.title}</b>
                <span className="truncate text-xs text-subtle">{item.text}</span>
              </span>
              {i === 0 ? (
                <button type="button" onClick={item.onClick} className={button(true, true)}>
                  {item.cta}
                </button>
              ) : (
                <button type="button" onClick={item.onClick} className={go}>
                  {item.cta} →
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="m-0 text-sm text-subtle">{t("home.todo.none")}</p>
      )}
    </section>
  );

  // Without the wallet: the account, its three figures and three verbs.
  const account = (
    <section className={card} aria-labelledby="home-account">
      <div className={cardHead}>
        <span id="home-account" className="text-[13px] font-semibold text-subtle">
          {t("home.account.title")}
        </span>
        <span
          className={cn(
            "ms-auto text-[13px] font-semibold",
            eid ? "tone-teal text-[var(--tone-ink)]" : "tone-amber text-[var(--tone-ink)]",
          )}
        >
          {eid ? t("home.identity.verified") : t("home.identity.unverified")}
        </span>
      </div>
      <div>
        <p className="m-0 truncate text-[36px] leading-[1.1] font-bold tracking-[-0.03em] text-foreground">
          {profile.name || profile.email}
        </p>
        <p className="mt-1.5 truncate text-[13px] text-subtle">
          {profile.email} · {t("home.account.joined", { day: formatDay(profile.created_at) || "—" })}
        </p>
      </div>
      <div className="grid grid-cols-3 border-y border-line">
        {(
          [
            ["profile.stat.organisations", profile.organisations.length],
            ["home.stat.apps", apps.length],
            ["profile.stat.sessions", profile.active_sessions],
          ] as [TranslationKey, number][]
        ).map(([label, value], i) => (
          <div key={label} className={cn("flex flex-col gap-0.5 py-3", i > 0 && "border-s border-line ps-4")}>
            <span className="text-xs text-subtle">{t(label)}</span>
            <b className="tabular text-sm text-foreground">{value}</b>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap gap-2">
        <button type="button" onClick={toProfile} className={button(true)}>
          {t("home.action.profile")}
        </button>
        <button type="button" onClick={() => setTab("apps")} className={button()}>
          {t("home.action.apps")}
        </button>
        <button type="button" onClick={() => setTab("activity")} className={button()}>
          {t("home.tab.activity")}
        </button>
      </div>
    </section>
  );

  const activity = (
    <section className={card} aria-labelledby="home-activity">
      <div className={cardHead}>
        <h2 id="home-activity" className={title}>
          {t("home.v2.feed.activity")}
        </h2>
        <button type="button" onClick={() => setTab("activity")} className={link}>
          {t("home.v2.all")}
        </button>
      </div>
      {home.dashboardError ? (
        <p className="m-0 text-sm text-danger">{home.dashboardError}</p>
      ) : !home.dashboard ? (
        <Skeleton className="h-24" />
      ) : home.dashboard.activity.length === 0 ? (
        <p className="m-0 text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>
      ) : (
        <ul className={rows}>
          {home.dashboard.activity.slice(0, 4).map((entry) => (
            <li key={entry.id} className={row}>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-sm font-semibold text-foreground">{auditAction(entry.action, t)}</b>
                <span className="truncate text-xs text-subtle">{auditTarget(entry, t) || "—"}</span>
              </span>
              <span className="shrink-0 text-xs font-semibold text-subtle">{formatTime(entry.created_at)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  const notifications = home.notifications;
  const open = (item: MyNotification) => {
    if (!item.read_at) {
      const at = new Date().toISOString();
      home.setNotifications((list) => list.map((n) => (n.id === item.id ? { ...n, read_at: at } : n)));
      api.markNotificationRead(item.id).catch(() => {});
    }
    if (item.link && isSitePath(item.link)) router.push(item.link);
  };
  const readAll = () => {
    const at = new Date().toISOString();
    home.setNotifications((list) => list.map((n) => ({ ...n, read_at: n.read_at ?? at })));
    api.markAllNotificationsRead().catch(() => {});
  };
  const unread = notifications?.filter((n) => !n.read_at).length ?? 0;
  const told = notifications ? (
    <section className={card} aria-labelledby="home-told">
      <div className={cardHead}>
        <h2 id="home-told" className={title}>
          {t("web.notifications.title")}
        </h2>
        {unread ? <span className={count(true)}>{unread}</span> : null}
        {unread ? (
          <button type="button" onClick={readAll} className={link}>
            {t("web.notifications.mark_all_read")}
          </button>
        ) : null}
      </div>
      {notifications.length === 0 ? (
        <p className="m-0 text-sm text-subtle">{t("home.notifications.none_t")}</p>
      ) : (
        <ul className={rows}>
          {notifications.slice(0, 4).map((item) => (
            <li key={item.id} className={row}>
              <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", item.read_at ? "bg-transparent" : "bg-accent")} />
              <button type="button" onClick={() => open(item)} className="flex min-w-0 flex-1 flex-col gap-0.5 text-start">
                <b className={cn("truncate text-sm text-foreground", item.read_at ? "font-medium" : "font-semibold")}>{item.title}</b>
                <span className="flex min-w-0 gap-1 text-xs text-subtle">
                  <span className="truncate">{item.body}</span>·<RelativeTime date={item.created_at} className="shrink-0" />
                </span>
              </button>
              {item.link && isSitePath(item.link) ? (
                <button type="button" onClick={() => open(item)} className={go}>
                  {t("home.v2.open")} →
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  ) : null;

  const organisations = (
    <section className={card} aria-labelledby="home-orgs">
      <div className={cardHead}>
        <h2 id="home-orgs" className={title}>
          {t("home.v2.orgs")}
        </h2>
        <span className="ms-auto flex gap-1">
          <button type="button" onClick={() => setAsking(true)} className={cn(link, "ms-0")}>
            + {t("home.v2.orgs.join")}
          </button>
          <button type="button" onClick={() => setFounding(true)} className={cn(link, "ms-0")}>
            {t("home.v2.orgs.found")}
          </button>
        </span>
      </div>
      {profile.organisations.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {profile.organisations.map((org) => (
            <button
              key={org.id}
              type="button"
              disabled={switching}
              onClick={() => void switchTo(org.id)}
              className="motion-press flex min-w-0 items-center gap-3 rounded-xl border border-line bg-surface p-3.5 text-start hover:border-line-strong"
            >
              <span
                aria-hidden
                className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-xs font-bold text-accent-subtle-foreground"
              >
                {initialsOf(org.name)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-sm font-semibold text-foreground">{org.name}</b>
                <span className="truncate text-xs text-subtle">{org.slug}</span>
              </span>
              <span aria-hidden className="text-lg text-foreground-subtle">
                ›
              </span>
            </button>
          ))}
        </div>
      ) : (
        <p className="m-0 text-sm text-subtle">{t("home.v2.orgs.none")}</p>
      )}
    </section>
  );

  return (
    <div className="w-full space-y-5" {...host}>
      {header}
      {slots?.notice}
      {slots?.top}
      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {slots?.top ? told : account}
        {todo}
      </div>
      {linkingEID ? (
        <EIDLogin
          link
          variant="signin"
          onLinked={() => {
            setLinkingEID(false);
            void home.load();
          }}
        />
      ) : null}
      {/* The same columns as the row above, so the cards' edges line up. */}
      <div className="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        {slots?.top ? slots.recent : told}
        {activity}
      </div>
      {organisations}
      <RepresentationsCard />

      <div id="home-profile" className="grid scroll-mt-24 grid-cols-1 gap-5 lg:grid-cols-2">
        <CredentialsSection
          username={profile.username ?? ""}
          hasPassword={!!profile.has_password}
          onChange={(next) => home.setProfile((p) => ({ ...p, ...next }))}
        />
        <PasskeysSection />
        {profile.has_password && <TwoFactorSection />}
        {eid ? (
          <div className="lg:col-span-2">
            <Suspense fallback={<Skeleton variant="card" className="h-40" />}>
              <MyEID />
            </Suspense>
          </div>
        ) : null}
        <LeaveSection />
      </div>

      {asking ? <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => setAsking(false)} /> : null}
      {founding ? <FoundOrganisationDialog onClose={() => setFounding(false)} /> : null}
      {slots?.sheets}
    </div>
  );
}
