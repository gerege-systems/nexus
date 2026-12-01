"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { useRouter } from "next/navigation";
import { RelativeTime } from "@/components/ui/relative-time";
import { cn } from "@/lib/utils";
import { Bell, BellOff, CheckCheck, RefreshCw } from "lucide-react";
import { api, type MyNotification } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { organisationNames } from "@/shared/activity-summary";
import { useTenants } from "@/shell/tenant-choices";
import { ActivityCard as SharedActivityCard, HomeCardHead, OVERVIEW_ROWS, SeeAll, card } from "@/shared/activity-card";

export { HomeCardHead, OVERVIEW_ROWS, SeeAll };

/** The server refuses anything else as a notification link; this is the same rule on the way out (NotificationBell). */
const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");

/**
 * «Шууд шинэчлэгдэнэ»: a quiet dot that says the page keeps itself current
 * (src/portals/me/home/use-live.ts), and the button to do it now. The dot pulses;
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
/** The shared card (shared/activity-card) with the organisations' names the person belongs to, for the full trail. */
export function ActivityCard(props: Omit<React.ComponentProps<typeof SharedActivityCard>, "names">) {
  const { tenants } = useTenants(Boolean(props.full));
  return <SharedActivityCard {...props} names={organisationNames(tenants)} />;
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
}: {
  /** The card's name; «Мэдэгдэл» unless said (the Inbox's «Хүсэлт» tab says its own). */
  title?: string;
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
