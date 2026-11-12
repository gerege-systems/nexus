"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, Building2, CircleCheck, FileText, IdCard, PenLine } from "lucide-react";
import { Card, Tabs, TabsContent, TabsList, TabsTrigger, cn } from "@gerege-systems/ui";
import { useSay } from "@/shared/landing-kit";
import { TIME_ZONE } from "@/shared/datetime";
import { type Tone } from "@/shared/tones";
import { OrganisationsSection } from "@/features/profile/organisations-section";
import { ActivityCard, HomeCardHead, LiveIndicator } from "./cards";
import { useLive } from "./use-live";
import type { PersonHomeData } from "./use-person-home";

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
 * The home's «Нүүр»: what is waiting, what to do next, what is new, their
 * and their organisations — the 2026-10 concept, drawn in the platform's own cards.
 * The platform holds no wallet figures, so the home shows none: a wallet app brings its own card.
 */
export function HomeBoard({ home }: { home: PersonHomeData }) {
  const say = useSay();
  const live = useLive(() => home.refresh());
  const profile = home.profile!;
  // «Тойм» and «Үйл явдал» as the organisation's dashboard has them: the tab is the address's (?tab=).
  const router = useRouter();
  const tab = useSearchParams().get("tab") === "activity" ? "activity" : "overview";
  const setTab = useCallback((next: string) => router.replace(next === "activity" ? "?tab=activity" : "?"), [router]);

  const unread = (home.notifications || []).filter((n) => !n.read_at).length;
  const eid = !!home.dashboard?.eid_linked;
  const today = new Intl.DateTimeFormat(say("mn-MN", "en-GB"), {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: TIME_ZONE,
  }).format(new Date());

  // What is left to do: each a row with where to do it.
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
  ].filter(Boolean) as { tone: Tone; icon: React.ReactNode; title: string; sub: string; href: string; action: string }[];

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

          <div className="grid grid-cols-1 gap-4">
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
              </section>
            </Card>
          </div>

          {/* The person's organisations; their apps are the menu's. */}
          <OrganisationsSection home={profile.home} organisations={profile.organisations} askToJoin />
        </TabsContent>

        <TabsContent value="activity" className="motion-tab mt-5">
          {/* What the person did; what they were told is the bell's and Мессеж › Мэдэгдэл's. */}
          <ActivityCard dashboard={home.dashboard} error={home.dashboardError} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
