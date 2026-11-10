"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  CircleCheck,
  FileText,
  IdCard,
  KeyRound,
  LayoutGrid,
  PenLine,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { Card, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";
import { useSay } from "@/shared/landing-kit";
import { TIME_ZONE } from "@/shared/datetime";
import { toneFor, type Tone } from "@/shared/tones";
import { OrganisationsSection } from "@/features/profile/organisations-section";
import { ActivityCard, HomeCardHead, LiveIndicator, NotificationsCard } from "./cards";
import { useLive } from "./use-live";
import type { PersonHomeData } from "./use-person-home";

const PLATFORM = "nexus.platform";

/** A tone's round mark, the design system's way of naming a thing by colour. */
function Mark({ tone, children, size = "size-9" }: { tone: Tone; children: React.ReactNode; size?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4",
        size,
        `tone-${tone}`,
      )}
    >
      {children}
    </span>
  );
}

const card = "overflow-hidden rounded-3xl border-line shadow-none";
const row = "flex items-center gap-3 px-5 py-3.5";
const pill =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-xs font-semibold text-foreground hover:bg-background-muted";

/**
 * The home's «Нүүр»: what is waiting, what to do next, the person's apps, what is new, their
 * organisations and how safe the account is — the 2026-10 concept, drawn in the platform's own cards.
 * The wallet has no data on the platform yet: its card is an example, and says so.
 */
export function HomeBoard({ home }: { home: PersonHomeData }) {
  const say = useSay();
  const live = useLive(() => home.refresh());
  const profile = home.profile!;
  const [passkeys, setPasskeys] = useState<number | null>(null);
  const [twoFactor, setTwoFactor] = useState<boolean | null>(null);
  const [apps, setApps] = useState<{ id: string; name: string; icon: string; path: string }[]>([]);
  const [feed, setFeed] = useState<"notifications" | "activity">("notifications");
  // «Тойм» and «Үйл явдал» as the organisation's dashboard has them: the tab is the address's (?tab=).
  const router = useRouter();
  const tab = useSearchParams().get("tab") === "activity" ? "activity" : "overview";
  const setTab = useCallback((next: string) => router.replace(next === "activity" ? "?tab=activity" : "?"), [router]);

  useEffect(() => {
    // Off on the console (auth.passkey_login, or no username sign-in): no passkey nudge or row.
    Promise.all([api.ssoConfig(), api.passkeys()]).then(
      ([sso, answer]) => setPasskeys(sso.passkey_login === false ? null : answer.passkeys.length),
      () => setPasskeys(null),
    );
    api.twoFactorStatus().then(
      (answer) => setTwoFactor(answer.enabled),
      () => setTwoFactor(null),
    );
    // The person's apps as the menu has them: one tile each, at the app's first screen.
    api.getMenus().then(
      (menus) => {
        const seen = new Map<string, { id: string; name: string; icon: string; path: string }>();
        for (const m of [...menus].sort((a, b) => a.order - b.order)) {
          if (!m.app_id || m.app_id === PLATFORM || !m.path || seen.has(m.app_id)) continue;
          seen.set(m.app_id, { id: m.app_id, name: m.app_name || m.label, icon: m.app_icon || m.icon, path: m.path });
        }
        setApps([...seen.values()]);
      },
      () => setApps([]),
    );
  }, []);

  const unread = (home.notifications || []).filter((n) => !n.read_at).length;
  const eid = !!home.dashboard?.eid_linked;
  const today = new Intl.DateTimeFormat(say("mn-MN", "en-GB"), {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date());

  // What is left to do: each a row with where to do it. Security is four things, counted below.
  const todo = [
    unread > 0 && {
      tone: "violet" as Tone,
      icon: <PenLine />,
      title: say(`${unread} шинэ зүйл хүлээж байна`, `${unread} new things waiting`),
      sub: say("Үйл явдал дээр хариулна", "Answer them in Activity"),
      href: "/account/messages/inbox",
      action: say("Харах", "Open"),
    },
    !eid && {
      tone: "amber" as Tone,
      icon: <IdCard />,
      title: say("e-ID-ээ холбох", "Link your e-ID"),
      sub: say("Данс тань баталгаажаагүй", "Your account is not verified"),
      href: "/account/profile",
      action: say("Холбох", "Link"),
    },
    passkeys === 0 && {
      tone: "blue" as Tone,
      icon: <KeyRound />,
      title: say("Passkey нэмэх", "Add a passkey"),
      sub: say("Хурууны хээ, царай эсвэл PIN", "Fingerprint, face or PIN"),
      href: "/account/settings",
      action: say("Нэмэх", "Add"),
    },
    twoFactor === false && {
      tone: "teal" as Tone,
      icon: <ShieldCheck />,
      title: say("Хоёр шатлалт баталгаажуулалт", "Two-step verification"),
      sub: say("Authenticator апп-аар хамгаалах", "Protect with an authenticator app"),
      href: "/account/settings",
      action: say("Асаах", "Turn on"),
    },
  ].filter(Boolean) as { tone: Tone; icon: React.ReactNode; title: string; sub: string; href: string; action: string }[];
  const guards = [!!profile.has_password, eid, (passkeys ?? 0) > 0, !!twoFactor];
  const safe = guards.filter(Boolean).length;

  const actions = [
    {
      tone: "violet" as Tone,
      icon: <PenLine />,
      title: say("Гарын үсэг зурах", "Sign"),
      sub: say("PDF-д e-ID-аар", "A PDF, with e-ID"),
      // The signing service (Үйлчилгээ › Гарын үсэг зурах), not «Үйл явдал».
      href: "/account/sign",
    },
    {
      tone: "blue" as Tone,
      icon: <ArrowUpRight />,
      title: say("Мөнгө илгээх", "Send money"),
      sub: say("Данс эсвэл утсаар", "To an account or a phone"),
    },
    {
      tone: "teal" as Tone,
      icon: <FileText />,
      title: say("Төлбөр нэхэх", "Request a payment"),
      sub: say("Нэхэмжлэх илгээх", "Send an invoice"),
    },
    {
      tone: "amber" as Tone,
      icon: <Building2 />,
      title: say("Байгууллага руу", "To an organisation"),
      sub: say("Шилжих, нэгдэх", "Switch or join"),
      switcher: true,
    },
  ];
  // «Байгууллага руу» opens the organisation switcher, as its own ⌘⇧0 does from anywhere.
  const openSwitcher = () =>
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "0", code: "Digit0", metaKey: true, ctrlKey: true, shiftKey: true }));

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-1.5">
          <h1 className="truncate text-[28px] leading-[1.1] tracking-[-0.03em] text-foreground">
            {say("Сайн байна уу,", "Hello,")} {profile.name || profile.email}
          </h1>
          <p className="text-sm text-subtle">
            {today}
            {unread > 0 ? ` · ${say(`Танд ${unread} шинэ зүйл хүлээж байна.`, `${unread} new things are waiting for you.`)}` : ""}
          </p>
        </div>
        <LiveIndicator updatedAt={live.updatedAt} running={live.running} onRefresh={() => void live.now()} />
      </header>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex h-auto! w-max gap-1 rounded-full! border border-line bg-surface! p-1! shadow-none!">
          {(["overview", "activity"] as const).map((value) => (
            <TabsTrigger
              key={value}
              value={value}
              className="org-tab motion-press after:hidden! h-9! rounded-full! px-[18px]! text-sm! font-semibold text-muted shadow-none! justify-center"
            >
              {value === "overview" ? say("Тойм", "Overview") : say("Үйл явдал", "Activity")}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="motion-tab mt-5 space-y-5">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {actions.map((action) => {
              const body = (
                <>
                  <Mark tone={action.tone}>{action.icon}</Mark>
                  <span className="flex min-w-0 flex-col">
                    <b className="truncate text-sm text-foreground">{action.title}</b>
                    <span className="truncate text-xs text-subtle">{action.sub}</span>
                  </span>
                </>
              );
              const cls = "flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 text-start hover:bg-background-muted";
              return action.href ? (
                <Link key={action.title} href={action.href} className={cls}>
                  {body}
                </Link>
              ) : (
                <button
                  key={action.title}
                  type="button"
                  disabled={!action.switcher}
                  onClick={action.switcher ? openSwitcher : undefined}
                  title={action.switcher ? undefined : say("Хэтэвч апп-тай холбогдсоны дараа", "Once a wallet app is connected")}
                  className={cn(cls, !action.switcher && "cursor-not-allowed opacity-60 hover:bg-surface")}
                >
                  {body}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
            <WalletCard />
            <Card asChild padding="none" className={card}>
              <section>
                <HomeCardHead
                  tone="violet"
                  icon={<CircleCheck />}
                  title={say("Танд хийх зүйл", "To do")}
                  count={todo.length || undefined}
                />
                {todo.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-subtle">
                    {say("Хийх зүйл алга — бүх зүйл бэлэн.", "Nothing to do — all set.")}
                  </p>
                ) : (
                  <ul className="divide-y divide-line">
                    {todo.map((item) => (
                      <li key={item.title} className={row}>
                        <Mark tone={item.tone}>{item.icon}</Mark>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <b className="truncate text-sm text-foreground">{item.title}</b>
                          <span className="truncate text-xs text-subtle">{item.sub}</span>
                        </span>
                        <Link href={item.href} className={pill}>
                          {item.action}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex items-center gap-3 border-t border-line px-5 py-3.5 text-xs font-semibold">
                  <span className="shrink-0 text-subtle">{say("Хамгаалалт", "Protection")}</span>
                  <span className="flex flex-1 gap-1" aria-hidden>
                    {guards.map((on, i) => (
                      <i key={i} className={cn("h-1.5 flex-1 rounded-full", on ? "bg-accent" : "bg-background-muted")} />
                    ))}
                  </span>
                  <span className="shrink-0 font-mono text-foreground">{safe}/4</span>
                </div>
              </section>
            </Card>
          </div>

          {/* The person's sign-in and protection, beside the apps they have (no store: installing is an organisation's). */}
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
            <Card asChild padding="none" className={card}>
              <section>
                <HomeCardHead
                  tone="teal"
                  icon={<ShieldCheck />}
                  title={say("Нэвтрэлт ба хамгаалалт", "Sign-in and protection")}
                  action={
                    <Link href="/account/settings" className={pill}>
                      {say("Тохируулах", "Set up")} <ArrowRight className="size-3.5" aria-hidden />
                    </Link>
                  }
                />
                <dl className="divide-y divide-line text-sm">
                  {[
                    [say("Нэвтрэх нэр ба нууц үг", "Username and password"), profile.username || profile.email, profile.has_password],
                    [say("Хоёр шатлалт баталгаажуулалт", "Two-step verification"), "Authenticator", twoFactor],
                    passkeys !== null && [
                      say("Passkey", "Passkeys"),
                      say("Хурууны хээ, царай, PIN", "Fingerprint, face, PIN"),
                      passkeys > 0,
                    ],
                  ]
                    .filter((r) => r !== false)
                    .map(([label, sub, on]) => (
                      <div key={String(label)} className={row}>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <dt className="truncate font-semibold text-foreground">{label}</dt>
                          <span className="truncate text-xs text-subtle">{sub}</span>
                        </span>
                        <dd className={cn("shrink-0 text-xs font-bold", on ? "text-success-text" : "text-warning")}>
                          {on ? say("Тохируулсан", "Set") : say("Унтраалттай", "Off")}
                        </dd>
                      </div>
                    ))}
                  <div className={row}>
                    <dt className="flex-1 font-semibold text-foreground">{say("Нээлттэй session", "Open sessions")}</dt>
                    <dd className="font-mono font-bold text-foreground">{profile.active_sessions}</dd>
                  </div>
                </dl>
              </section>
            </Card>
            {apps.length ? (
              <Card asChild padding="none" className={card}>
                <section>
                  <HomeCardHead tone="blue" icon={<LayoutGrid />} title={say("Миний аппууд", "My apps")} count={apps.length || undefined} />
                  <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
                    {apps.map((app) => (
                      <Link
                        key={app.id}
                        href={app.path}
                        className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:bg-background-muted"
                      >
                        <Mark tone={toneFor(app.id)} size="size-10">
                          <MenuIcon name={app.icon} />
                        </Mark>
                        <b className="min-w-0 truncate text-sm text-foreground">{app.name}</b>
                      </Link>
                    ))}
                  </div>
                </section>
              </Card>
            ) : null}
          </div>

          <OrganisationsSection home={profile.home} organisations={profile.organisations} askToJoin />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-5">
          <div className="space-y-2">
            <div
              className="flex gap-1 rounded-full border border-line bg-surface p-1 text-sm font-semibold"
              role="tablist"
              aria-label={say("Шинэ зүйл", "What's new")}
            >
              {(["notifications", "activity"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={feed === value}
                  onClick={() => setFeed(value)}
                  className={cn(
                    "flex-1 rounded-full px-3 py-1.5",
                    feed === value ? "bg-accent-soft text-accent-subtle-foreground" : "text-muted hover:text-foreground",
                  )}
                >
                  {value === "notifications" ? say("Мэдэгдэл", "Notifications") : say("Миний үйлдэл", "My actions")}
                  {value === "notifications" && unread > 0 ? ` · ${unread}` : ""}
                </button>
              ))}
            </div>
            {feed === "notifications" ? (
              <NotificationsCard title={say("Шинэ зүйл", "What's new")} items={home.notifications || []} onItems={home.setNotifications} />
            ) : (
              <ActivityCard dashboard={home.dashboard} error={home.dashboardError} />
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

/** The wallet, as an example until a wallet app gives the platform its figures. */
function WalletCard() {
  const say = useSay();
  const bars = [3, 5, 2, 4, 6, 3, 2, 4, 9, 4, 3, 2, 5, 3];
  const money = (n: number) => `${n < 0 ? "-" : n > 0 ? "+" : ""}₮${Math.abs(n).toLocaleString("en-US")}`;
  const moves = useMemo(
    () => [
      { title: say("Цалин", "Salary"), sub: "Гэрэгэ Системс · 10.25", amount: 1_200_000 },
      { title: say("Болдод илгээсэн", "Sent to Bold"), sub: say("Шилжүүлэг · 10.24", "Transfer · 10.24"), amount: -80_000 },
      { title: "Номин супермаркет", sub: say("Худалдан авалт · 10.23", "Purchase · 10.23"), amount: -54_300 },
    ],
    [say],
  );
  return (
    <Card asChild padding="none" className={card}>
      <section className="grid grid-cols-1 md:grid-cols-[1fr_1fr]">
        <div className="flex flex-col gap-4 bg-accent p-5 text-on-accent">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-sm font-semibold opacity-90">
              <Wallet className="size-4" aria-hidden /> {say("Нийт үлдэгдэл", "Total balance")}
            </span>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold">{say("Жишээ", "Example")}</span>
          </div>
          <b className="font-mono text-[34px] leading-none tracking-tight">₮2,450,000</b>
          <span className="flex h-12 items-end gap-1" aria-hidden>
            {bars.map((h, i) => (
              <i key={i} className="flex-1 rounded-sm bg-white/30" style={{ height: `${h * 10}%` }} />
            ))}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {[
              [<ArrowUpRight key="s" />, say("Илгээх", "Send")],
              [<ArrowDownLeft key="r" />, say("Хүлээн авах", "Receive")],
              [<FileText key="q" />, say("Нэхэх", "Request")],
            ].map(([icon, label]) => (
              <button
                key={String(label)}
                type="button"
                disabled
                className="flex cursor-not-allowed flex-col items-center gap-1 rounded-xl bg-white/15 py-2 text-xs font-semibold [&>svg]:size-4"
              >
                {icon}
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-col">
          <div className="grid grid-cols-3 divide-x divide-line border-b border-line text-xs">
            {[
              [say("Орлого", "Income"), 1_200_000],
              [say("Зарлага", "Spent"), -640_000],
              [say("Цэвэр", "Net"), 560_000],
            ].map(([label, n]) => (
              <span key={String(label)} className="flex min-w-0 flex-col gap-0.5 px-3 py-3">
                <span className="text-subtle">{label}</span>
                <b className={cn("truncate font-mono", Number(n) < 0 ? "text-foreground" : "text-success-text")}>{money(Number(n))}</b>
              </span>
            ))}
          </div>
          <p className="flex items-center gap-2 px-4 pt-3 pb-1 text-sm font-bold text-foreground">
            <Sparkles className="size-3.5 text-subtle" aria-hidden /> {say("Сүүлийн гүйлгээ", "Recent")}
          </p>
          <ul className="divide-y divide-line">
            {moves.map((move) => (
              <li key={move.title} className="flex items-center gap-3 px-4 py-2.5">
                <Mark tone={move.amount > 0 ? "teal" : "blue"} size="size-8">
                  {move.amount > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}
                </Mark>
                <span className="flex min-w-0 flex-1 flex-col">
                  <b className="truncate text-sm text-foreground">{move.title}</b>
                  <span className="truncate text-xs text-subtle">{move.sub}</span>
                </span>
                <b className={cn("shrink-0 font-mono text-xs", move.amount > 0 ? "text-success-text" : "text-foreground")}>
                  {money(move.amount)}
                </b>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </Card>
  );
}
