"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 *
 * The person's home on a phone — inside Telegram (embed.*), a native shell or
 * a phone's browser. The desktop home (PersonHome) is a two-column board of
 * cards; a phone wants one column the way a native app draws it: the person at
 * the top, a word about eID, four actions, the apps as a grid of icons, and
 * grouped lists (what came in, what was done, where they belong). The same data
 * (usePersonHome) and the same sections for security; only the arrangement is
 * the phone's.
 */

import { Suspense, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Skeleton, cn } from "@gerege-systems/ui";
import { Activity, Bell, ChevronRight, Fingerprint, LayoutGrid, Plus, Settings, ShieldCheck } from "lucide-react";

import { api } from "@/shell/api";
import { isEmbedHost } from "@/shared/miniapp-guest";
import { useI18n } from "@/shared/i18n";
import { dayKey, formatMoment, formatTime } from "@/shared/datetime";
import { PERSON_SCREENS, withScreens } from "@/shared/person-screens";
import EIDLogin from "@/features/auth/eid-login";
import { PersonAppIcon } from "@/features/profile/person-apps";
import { OrganisationsSection } from "@/features/profile/organisations-section";
import { LeaveSection } from "@/features/profile/leave-section";
import { CredentialsSection } from "@/features/profile/credentials-section";
import { shownEmail } from "@/shared/shown-email";
import { PasskeysSection } from "@/features/profile/passkeys-section";
import { NotificationMailSection } from "@/features/profile/notification-mail-section";
import { TwoFactorSection } from "@/features/profile/two-factor-section";
import { ActivityCard, ActivityRow, NotificationsCard } from "./cards";
import type { PersonHomeData } from "./use-person-home";
import type { HomeNav, MoneySlots } from "./person-home";

const MyEID = dynamic(() => import("@/app/(account)/account/(home)/eid/page"));

type View = "home" | "transactions" | "activity" | "security";

// A phone is below `md`, or the embed line at any width. The server and the
// first paint assume the board.
// Asked as "is it at least md", the way the shell asks (tests/setup.ts answers
// every query true, which is the desktop).
const WIDE = "(min-width: 768px)";
export function usePhone(): boolean {
  return useSyncExternalStore(
    (changed) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    // The embed line is a phone app at every width.
    () => isEmbedHost(window.location.host) || !window.matchMedia(WIDE).matches,
    () => false,
  );
}

const group = "overflow-hidden rounded-2xl border border-line bg-surface";
const heading = "mb-2 flex items-baseline justify-between px-1 text-[13px] font-semibold text-subtle";

export function PersonHomeMobile({ home, money }: { home: PersonHomeData; money?: (nav: HomeNav) => MoneySlots }) {
  const { t, locale } = useI18n();
  const [view, setView] = useState<View>("home");
  const [linkingEID, setLinkingEID] = useState(false);
  const [allActivity, setAllActivity] = useState(false);
  // On the embed line the bar carries the person and the Settings tab carries
  // the account (src/shell/embed-settings): the home is the home only.
  const [embedded] = useState(() => typeof window !== "undefined" && isEmbedHost(window.location.host));
  // The wallet's cards, when the person holds it (WalletHome): its money at the
  // top of the home and its own view for the movements.
  const slots = money?.({
    openTab: (tab) => setView(tab === "transactions" && slots?.transactions ? "transactions" : tab === "activity" ? "activity" : "home"),
  });
  const views: View[] = [...(["home", "transactions", "activity", "security"] as const)].filter(
    (value) => (value !== "transactions" || !!slots?.transactions) && (value !== "security" || !embedded),
  );
  const profile = home.profile!;
  const apps = withScreens(home.apps);
  const name = profile.name || shownEmail(profile.email);
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const eidLinked = home.dashboard?.eid_linked ?? profile.identities.some((identity) => identity.kind === "eid");
  const unread = (home.notifications || []).filter((item) => !item.read_at);
  const today = dayKey(new Date());

  const actions = [
    { href: "/account/apps", icon: <Plus />, label: t("home.m.add_app"), tone: "violet" },
    { href: "/account/eid", icon: <Fingerprint />, label: t("home.m.my_eid"), tone: "blue" },
    { onClick: () => setView("activity"), icon: <Activity />, label: t("home.m.activity"), tone: "red" },
    { href: "/account/settings", icon: <Settings />, label: t("home.m.settings"), tone: "teal" },
  ].filter((action) => !embedded || action.href !== "/account/settings");

  function open(item: { id: string; link: string; read_at: string | null }) {
    if (!item.read_at) {
      void api.markNotificationRead(item.id).catch(() => {});
      home.setNotifications((items) => items.map((x) => (x.id === item.id ? { ...x, read_at: new Date().toISOString() } : x)));
    }
    if (item.link) window.location.assign(item.link);
  }

  return (
    <div className="-mx-1 flex w-full flex-col gap-5 pb-4">
      {/* The person, as a native app's large title. */}
      <header className={cn("flex items-center gap-3.5 px-1 pt-1", embedded && "hidden")}>
        <span
          aria-hidden
          className="tone-blue grid size-14 shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-lg font-extrabold text-[var(--tone-fg)]"
        >
          {initials}
        </span>
        <span className="min-w-0">
          <span className="block text-sm text-subtle">{t("home.m.hello")}</span>
          <h1 className="text-[24px] leading-tight font-extrabold tracking-[-0.02em] break-words text-foreground">{name}</h1>
        </span>
      </header>

      {/* iOS-style segmented control: three views, one at a time. The embed
          line has none: its home is one screen, its account the Settings tab. */}
      {embedded ? null : (
        <div
          role="tablist"
          aria-label={t("home.m.sections")}
          className={cn(
            "grid rounded-xl bg-background-muted p-1",
            ["grid-cols-1", "grid-cols-2", "grid-cols-3", "grid-cols-4"][views.length - 1],
          )}
        >
          {views.map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={cn(
                "h-9 rounded-[9px] text-[13px] font-semibold text-subtle transition",
                view === value && "bg-surface text-foreground shadow-[0_1px_3px_rgb(15_26_74/12%)]",
              )}
            >
              {t(
                value === "home"
                  ? "home.m.home"
                  : value === "transactions"
                    ? "home.tab.transactions"
                    : value === "activity"
                      ? "home.m.activity"
                      : "home.m.security",
              )}
            </button>
          ))}
        </div>
      )}

      {view === "home" && (
        <>
          {/* A word about a wallet that is off is not the mini app's business. */}
          {embedded ? null : slots?.notice}
          {slots?.top}
          {/* On the embed line linking eID is the Settings tab's. */}
          {embedded ? null : linkingEID ? (
            <EIDLogin
              link
              variant="signin"
              onLinked={() => {
                setLinkingEID(false);
                void home.load();
              }}
            />
          ) : (
            <div className={cn(group, "flex items-center gap-3 p-3.5")}>
              <span
                aria-hidden
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5",
                  eidLinked ? "tone-teal" : "tone-amber",
                )}
              >
                {eidLinked ? <ShieldCheck /> : <Fingerprint />}
              </span>
              <span className="min-w-0 flex-1">
                <b className="block text-[15px] text-foreground">{t(eidLinked ? "home.m.eid_linked" : "home.m.eid_unlinked")}</b>
                {eidLinked ? null : <span className="block text-xs leading-snug text-subtle">{t("home.m.eid_unlinked_d")}</span>}
              </span>
              {eidLinked ? null : (
                <button
                  type="button"
                  onClick={() => setLinkingEID(true)}
                  className="h-9 shrink-0 rounded-full bg-accent px-4 text-[13px] font-bold text-accent-foreground"
                >
                  {t("home.m.eid_link")}
                </button>
              )}
            </div>
          )}

          {/* On the embed line each of these already has its place: the apps
              header, the eID card, the segmented control, the Settings tab. */}
          {embedded ? null : (
            <nav aria-label={t("home.tab.label")} className={cn("grid gap-2", actions.length === 3 ? "grid-cols-3" : "grid-cols-4")}>
              {actions.map((action) => {
                const inner = (
                  <>
                    <span
                      aria-hidden
                      className={cn(
                        `tone-${action.tone}`,
                        "grid size-12 place-items-center rounded-2xl bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-[22px]",
                      )}
                    >
                      {action.icon}
                    </span>
                    <span className="line-clamp-2 text-center text-[11.5px] leading-tight font-semibold text-foreground">
                      {action.label}
                    </span>
                  </>
                );
                const cls =
                  "motion-press flex flex-col items-center gap-1.5 rounded-2xl py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring";
                return action.href ? (
                  <Link key={action.label} href={action.href} className={cls}>
                    {inner}
                  </Link>
                ) : (
                  <button key={action.label} type="button" onClick={action.onClick} className={cls}>
                    {inner}
                  </button>
                );
              })}
            </nav>
          )}

          {home.dashboard && !embedded ? (
            <p className="px-1 text-[13px] text-subtle">
              {t("home.m.figures", { orgs: profile.organisations.length, apps: apps.length, actions: home.dashboard.actions_last_7_days })}
            </p>
          ) : null}

          <section>
            <h2 className={heading}>
              <span>{t("home.apps.title")}</span>
              <Link href="/account/apps" className="text-[13px] font-semibold text-accent">
                {t("home.m.add_app")}
              </Link>
            </h2>
            {apps.length === 0 ? (
              <Link href="/account/apps" className={cn(group, "flex items-center gap-3 p-3.5 text-sm text-subtle")}>
                <span
                  aria-hidden
                  className="tone-violet grid size-10 place-items-center rounded-xl border-[1.5px] border-dashed border-[var(--tone-line)] text-[var(--tone-fg)] [&>svg]:size-5"
                >
                  <LayoutGrid />
                </span>
                <span className="flex-1">{t("home.apps.none")}</span>
                <ChevronRight className="size-4 shrink-0" aria-hidden />
              </Link>
            ) : (
              <ul className={cn(group, "grid grid-cols-4 gap-x-2 gap-y-4 p-4")}>
                {apps.map((app) => {
                  const label = app.translations?.[locale]?.name || app.name;
                  return (
                    <li key={app.id}>
                      <Link
                        href={PERSON_SCREENS[app.slug]}
                        aria-label={t("profile.dashboard.apps_open", { name: label })}
                        className="motion-press flex flex-col items-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <PersonAppIcon src={app.icon_url} className="tone-violet size-14 rounded-[16px] [&>svg]:size-6" />
                        <span className="line-clamp-2 w-full text-center text-[11.5px] leading-tight font-semibold text-foreground">
                          {label}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {unread.length > 0 ? (
            <section>
              <h2 className={heading}>
                <span>{t("home.m.notifications")}</span>
                <span>{unread.length}</span>
              </h2>
              <ul className={cn(group, "divide-y divide-line")}>
                {unread.slice(0, 3).map((item) => (
                  <li key={item.id}>
                    <button type="button" onClick={() => open(item)} className="flex w-full items-start gap-3 px-4 py-3 text-start">
                      <span
                        aria-hidden
                        className="tone-blue mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4"
                      >
                        <Bell />
                      </span>
                      <span className="min-w-0 flex-1">
                        <b className="block truncate text-sm text-foreground">{item.title}</b>
                        {item.body ? <span className="line-clamp-2 text-xs text-subtle">{item.body}</span> : null}
                      </span>
                      <span className="shrink-0 text-[11px] text-subtle">
                        {dayKey(item.created_at) === today ? formatTime(item.created_at) : formatMoment(item.created_at)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {slots?.recent}

          <section>
            <h2 className={heading}>
              <span>{t("home.m.recent")}</span>
            </h2>
            <div className={group}>
              {!home.dashboard ? (
                <div className="p-4">
                  <Skeleton className="h-16 w-full" />
                </div>
              ) : home.dashboard.activity.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-subtle">{t("profile.dashboard.no_activity")}</p>
              ) : (
                <>
                  <ul className="[&>li]:px-4">
                    {home.dashboard.activity.slice(0, allActivity ? undefined : 4).map((entry) => (
                      <ActivityRow
                        key={entry.id}
                        entry={entry}
                        when={dayKey(entry.created_at) === today ? formatTime(entry.created_at) : formatMoment(entry.created_at)}
                      />
                    ))}
                  </ul>
                  {/* With no tabs on the embed line, «all» opens the list where it is. */}
                  {allActivity || home.dashboard.activity.length <= 4 ? null : (
                    <button
                      type="button"
                      onClick={() => (embedded ? setAllActivity(true) : setView("activity"))}
                      className="flex w-full items-center justify-between border-t border-line px-4 py-3 text-sm font-semibold text-accent"
                    >
                      {t("home.m.see_all")}
                      <ChevronRight className="size-4" aria-hidden />
                    </button>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Founding, joining and the sandbox are the full site's; the
              organisation is switched in the Settings tab. */}
          {embedded ? null : <OrganisationsSection home={profile.home} organisations={profile.organisations} askToJoin />}
        </>
      )}

      {view === "transactions" && slots?.transactions}

      {view === "activity" && (
        <div className="flex flex-col gap-4">
          {home.notifications ? <NotificationsCard items={home.notifications} onItems={home.setNotifications} full /> : null}
          <ActivityCard dashboard={home.dashboard} error={home.dashboardError} full />
        </div>
      )}

      {view === "security" && (
        <div className="flex flex-col gap-4">
          <CredentialsSection
            username={profile.username ?? ""}
            hasPassword={!!profile.has_password}
            onChange={(next) => home.setProfile((p) => ({ ...p, ...next }))}
          />
          <PasskeysSection />
          {profile.has_password && <TwoFactorSection />}
          <NotificationMailSection />
          {eidLinked ? (
            <Suspense fallback={<Skeleton variant="card" className="h-40" />}>
              <MyEID />
            </Suspense>
          ) : null}
          <LeaveSection />
        </div>
      )}
      {slots?.sheets}
    </div>
  );
}
