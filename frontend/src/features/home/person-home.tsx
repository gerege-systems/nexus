"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { Suspense, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Skeleton, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { LayoutGrid, Plus } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { holds, withScreens } from "@/shared/person-screens";
import { useSheetHost, useTabDirection } from "@/shared/motion";
import EIDLogin from "@/features/auth/eid-login";
import { PersonApps } from "@/features/profile/person-apps";
import { OrganisationsSection, RepresentationsCard } from "@/features/profile/organisations-section";
import { LeaveSection } from "@/features/profile/leave-section";
import { CredentialsSection } from "@/features/profile/credentials-section";
import { PasskeysSection } from "@/features/profile/passkeys-section";
import { TwoFactorSection } from "@/features/profile/two-factor-section";
import { AccountCards, ActivityCard, HomeCardHead, LiveIndicator, NotificationsCard, SeeAll } from "./cards";
import { useLive } from "./use-live";
import type { PersonHomeData } from "./use-person-home";
import { PersonHomeMobile, usePhone } from "./person-home-mobile";

// Fetched when the person holds the mini app platform, and only then.
const MiniAppStrip = dynamic(() => import("./mini-app-strip"));
// The person's record at the eID CA, asked for when the tab is opened.
const MyEID = dynamic(() => import("@/app/(account)/account/(home)/eid/page"));

// The overview and the profile are one tab, «Профайл»: the summary on top (its
// account card links eID), the person's sign-in and organisations below it.
const ALL_TABS = ["overview", "transactions", "apps", "activity"] as const;
export type HomeTab = (typeof ALL_TABS)[number] | "profile" | "eid";

/**
 * What the wallet adds to the home when the person holds it. Every slot is
 * optional: a wallet that is loading fills `top` with its skeleton, one that
 * is switched off (503) fills only `notice`, and the home draws its own
 * account cards wherever the wallet left `top` empty.
 */
export interface MoneySlots {
  /** Beside the title — the period picker. */
  header?: ReactNode;
  /** The top of the overview: the money cards, in place of the account cards. */
  top?: ReactNode;
  /** A calm word above the account cards — the wallet is not on here, not turned on for you, or did not answer. */
  notice?: ReactNode;
  /** The latest movements, beside the activity and the notifications. */
  recent?: ReactNode;
  /** The transactions tab; without it the tab is not offered. */
  transactions?: ReactNode;
  /** The sheets the money cards open. */
  sheets?: ReactNode;
  /** Read again by the live update, with the home's own activity. */
  refresh?: () => Promise<unknown>;
}

export interface HomeNav {
  openTab: (tab: HomeTab) => void;
}

/**
 * The person's home after sign-in (/account/dashboard), laid out as a financial
 * overview: title and period, pill tabs with a live indicator, a large card
 * with three verbs beside three stat cards and a fanned stack on the brand
 * colour, then the person's apps, mini apps, identity and what happened.
 *
 * Generic on purpose. Which cards fill the top is decided by what the person
 * holds (GET /person/apps): the wallet's money cards when the deployment has a
 * wallet and the person holds it (src/features/home/WalletHome, loaded on
 * demand), the account's own cards otherwise. The «Профайл» tab is the overview
 * and the whole profile below it, the person's record at the eID CA included
 * (there is no separate profile screen: /account/profile opens it). ?tab= picks
 * the opening tab.
 */
/** The home: on a phone as a native app draws it (PersonHomeMobile), elsewhere the board. */
export function PersonHome(props: { home: PersonHomeData; money?: (nav: HomeNav) => MoneySlots }) {
  return usePhone() ? <PersonHomeMobile {...props} /> : <PersonBoard {...props} />;
}

function PersonBoard({ home, money }: { home: PersonHomeData; money?: (nav: HomeNav) => MoneySlots }) {
  const { t } = useI18n();
  const host = useSheetHost();
  // The tab is the address's (?tab=): a link like /account/dashboard?tab=apps opens
  // it, and the shell's panel lists the tabs under Хянах самбар and marks the
  // open one. The old ?tab=profile and ?tab=eid open «Профайл».
  const router = useRouter();
  const asked = useSearchParams().get("tab");
  const tab: HomeTab = asked && (ALL_TABS as readonly string[]).includes(asked) ? (asked as HomeTab) : "overview";
  const setTab = (next: HomeTab) =>
    router.replace(next === "overview" || next === "profile" || next === "eid" ? "?" : `?tab=${next}`, { scroll: false });
  // The profile half of the «Профайл» tab, below the summary.
  const toProfile = () => document.getElementById("home-profile")?.scrollIntoView({ behavior: "smooth", block: "start" });

  const slots = money?.({ openTab: setTab });
  const tabs = ALL_TABS.filter((value) => value !== "transactions" || slots?.transactions);
  const active = (tabs as readonly string[]).includes(tab) ? (tab as (typeof ALL_TABS)[number]) : "overview";
  const direction = useTabDirection(tabs, active);
  const live = useLive(() => Promise.all([home.refresh(), slots?.refresh?.()]));

  const profile = home.profile!;
  const [linkingEID, setLinkingEID] = useState(false);
  const hasMiniApps = holds(home.apps, "miniapp");
  const hasScreens = withScreens(home.apps).length > 0;

  const appCount = withScreens(home.apps).length;
  const counts: Partial<Record<HomeTab, number>> = { apps: appCount, activity: home.dashboard?.actions_last_7_days };
  // The home's own App Store (/apps), the person's to use.
  const addApp = (
    <Link
      href="/account/apps"
      className="motion-press tone-violet inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-[var(--tone-fg)] px-[18px] text-sm font-bold text-white [&>svg]:size-4"
    >
      <Plus aria-hidden />
      {t("home.apps.add")}
    </Link>
  );
  const noApps = (full: boolean) => (
    <section className={cn("overflow-hidden rounded-3xl border border-line bg-surface", !full && "flex flex-col")}>
      {full ? (
        <HomeCardHead tone="violet" icon={<LayoutGrid />} title={t("home.apps.title")} count={0} action={addApp} />
      ) : (
        <HomeCardHead
          tone="violet"
          icon={<LayoutGrid />}
          title={t("home.apps.title")}
          action={<SeeAll onClick={() => setTab("apps")}>{t("home.cta.all")}</SeeAll>}
        />
      )}
      <div className={cn("flex flex-1 flex-col items-center justify-center text-center", full ? "gap-3.5 px-6 py-12" : "gap-2.5 p-6")}>
        <span aria-hidden className="tone-violet flex gap-2">
          {[0, 1, 2].map((i) =>
            i === (full ? 1 : 2) ? (
              <span
                key={i}
                className={cn(
                  "grid place-items-center bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5",
                  full ? "size-12 rounded-[14px]" : "size-10 rounded-[12px]",
                )}
              >
                <LayoutGrid />
              </span>
            ) : (
              <span
                key={i}
                className={cn(
                  "border-[1.5px] border-dashed border-[var(--tone-line)]",
                  full ? "size-12 rounded-[14px]" : "size-10 rounded-[12px]",
                )}
              />
            ),
          )}
        </span>
        <b className={cn("text-foreground", full ? "text-base" : "text-sm")}>{t("home.apps.none")}</b>
        <span className={cn("text-subtle", full ? "max-w-[460px] text-sm leading-[1.55]" : "max-w-[320px] text-xs leading-normal")}>
          {t(full ? "home.apps.none_full" : "home.apps.none_d")}
        </span>
      </div>
    </section>
  );

  return (
    // The whole work area, on the shell's own background: no panel of its own.
    <div className="w-full space-y-5" {...host}>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="truncate text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">
            {t("home.view.greeting", { name: profile.name || profile.email })}
          </h1>
          <p className="truncate text-sm text-subtle">{slots?.top ? t("home.view.subtitle_money") : t("home.view.subtitle")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {slots?.header}
          <LiveIndicator updatedAt={live.updatedAt} running={live.running} onRefresh={() => void live.now()} />
        </div>
      </header>

      <Tabs value={active} onValueChange={(value) => setTab(value as HomeTab)}>
        {/* A phone is narrower than five pills: the row scrolls inside itself, the page never sideways. */}
        <div className="-mx-1 max-w-full min-w-0 overflow-x-auto px-1 py-0.5">
          <TabsList
            aria-label={t("home.tab.label")}
            className="flex h-auto! w-max gap-1 rounded-full! border border-line bg-surface! p-1! shadow-none!"
          >
            {tabs.map((value) => (
              <TabsTrigger
                key={value}
                value={value}
                className="org-tab motion-press after:hidden! h-9! gap-2! rounded-full! px-4! text-sm! font-semibold text-muted shadow-none!"
              >
                {t(value === "overview" ? "home.tab.profile" : `home.tab.${value}`)}
                {counts[value] !== undefined ? (
                  <span className="grid h-5 min-w-[22px] place-items-center rounded-full bg-background-muted px-1.5 font-mono text-[11px] font-bold text-subtle">
                    {counts[value]}
                  </span>
                ) : null}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="overview" className="motion-tab mt-5 space-y-4" data-direction={direction}>
          {slots?.notice}
          {slots?.top}
          {/* eID linking, opened from the account card: the flow itself, nothing around it. */}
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
          {/* One flowing grid, two columns: the account (unless the wallet's
              cards took the top) and what happened, then the apps and the
              organisations. */}
          <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">
            {slots?.top ? null : (
              <AccountCards
                profile={profile}
                dashboard={home.dashboard}
                apps={home.apps}
                onApps={() => setTab("apps")}
                onProfile={toProfile}
                onActivity={() => setTab("activity")}
                onLinkEID={() => setLinkingEID(true)}
              />
            )}
            <ActivityCard dashboard={home.dashboard} error={home.dashboardError} onSeeAll={() => setTab("activity")} />
            {hasScreens ? (
              <PersonApps apps={home.apps} action={<SeeAll onClick={() => setTab("apps")}>{t("home.cta.all")}</SeeAll>} />
            ) : (
              noApps(false)
            )}
            <OrganisationsSection home={profile.home} organisations={profile.organisations} askToJoin />
          </div>
          <RepresentationsCard />
          {hasMiniApps ? <MiniAppStrip limit={6} index={6} /> : null}
          {slots?.recent}
          {/* Side by side, as the cards above it: two columns of the profile's cards. */}
          <div id="home-profile" className="grid grid-cols-1 scroll-mt-24 gap-4 lg:grid-cols-2">
            <CredentialsSection
              username={profile.username ?? ""}
              hasPassword={!!profile.has_password}
              onChange={(next) => home.setProfile((p) => ({ ...p, ...next }))}
            />
            <PasskeysSection />
            {profile.has_password && <TwoFactorSection />}
            {/* The person's record at the eID CA, when eID is linked: the old «Миний eID» tab. Its own boundary. */}
            {active === "overview" && profile.identities.some((identity) => identity.kind === "eid") ? (
              <div className="lg:col-span-2">
                <Suspense fallback={<Skeleton variant="card" className="h-40" />}>
                  <MyEID />
                </Suspense>
              </div>
            ) : null}
            <LeaveSection />
          </div>
        </TabsContent>

        {slots?.transactions ? (
          <TabsContent value="transactions" className="motion-tab mt-5" data-direction={direction}>
            {slots.transactions}
          </TabsContent>
        ) : null}

        <TabsContent value="apps" className="motion-tab mt-5 space-y-4" data-direction={direction}>
          {hasScreens ? (
            <>
              <PersonApps apps={home.apps} action={addApp} />
              {hasMiniApps ? <MiniAppStrip /> : null}
            </>
          ) : (
            noApps(true)
          )}
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-5" data-direction={direction}>
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <ActivityCard dashboard={home.dashboard} error={home.dashboardError} full />
            {home.notifications ? <NotificationsCard items={home.notifications} onItems={home.setNotifications} full /> : null}
          </div>
        </TabsContent>
      </Tabs>

      {slots?.sheets}
    </div>
  );
}
