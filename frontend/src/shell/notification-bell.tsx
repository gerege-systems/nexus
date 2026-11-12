"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, Check, FileText, LayoutGrid, PenLine, ShieldAlert, UserPlus, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger, RelativeTime, cn } from "@gerege-systems/ui";
import { api, type MyNotification } from "@/shell/api";
import { asksSomething } from "@/shared/notification-asks";
import { usePoll } from "@/shared/hooks/use-poll";
import { useI18n } from "@/shared/i18n";
import type { Tone } from "@/shared/tones";

/** How often the badge asks again while the page is open and in front of the person. */
const POLL_MS = 60_000;

/** The server refuses anything else; this is the same rule on the way out. */
const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");

// What a message is about, read from its app and kind (the module's own
// words): the icon and colour of its square. First match wins.
const LOOKS: [RegExp, LucideIcon, Tone][] = [
  [/sign|esign|гарын/i, PenLine, "teal"],
  [/secur|login|device|session|password|alert/i, ShieldAlert, "red"],
  [/join|member|invit|request/i, UserPlus, "blue"],
  [/store|app|install|update|version/i, LayoutGrid, "violet"],
  [/doc|file|archive/i, FileText, "teal"],
];
export const lookOf = (n: MyNotification): [LucideIcon, Tone] => {
  const found = LOOKS.find(([pattern]) => pattern.test(`${n.app} ${n.kind}`));
  return found ? [found[1], found[2]] : [Bell, "blue"];
};

/**
 * What modules told this person (nexus.Notify), in the workspace header: the
 * 2026-10 «Мэдэгдэл — хонхны цонх» design.
 *
 * The count is polled; the list is fetched when the panel opens, so a closed
 * bell costs one small request a minute. Choosing a message marks it read and
 * goes to its link, when it has one. `appName` turns a message's module id
 * into the name the rail shows.
 */
export default function NotificationBell({
  appName,
  variant = "classic",
}: {
  appName?: (id: string) => string | undefined;
  variant?: "classic" | "v2";
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<MyNotification[] | null>(null);
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  // The v2 design's third filter: what asks something of the person.
  const [filter, setFilter] = useState<"all" | "unread" | "requests">("all");

  const refreshCount = useCallback(() => {
    api.getMyUnreadCount().then(
      (r) => setUnread(r.unread),
      () => {},
    );
  }, []);

  useEffect(() => {
    refreshCount();
  }, [refreshCount]);
  // A hidden tab asks nothing, and asks at once on coming back (src/shared/hooks/use-poll).
  usePoll(refreshCount, POLL_MS);

  useEffect(() => {
    if (!open) return;
    api.getMyNotifications().then(
      (r) => setItems(r.items),
      () => setItems([]),
    );
    refreshCount();
  }, [open, refreshCount]);

  const choose = (item: MyNotification) => {
    if (!item.read_at) {
      setItems((list) => list?.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)) ?? null);
      setUnread((n) => Math.max(0, n - 1));
      api.markNotificationRead(item.id).catch(() => {});
    }
    // A request (an ask) opens on «Ирсэн хүсэлт», where every one of them is answered; the rest on their link.
    const to = asksSomething(item) ? "/account/messages/inbox" : item.link && isSitePath(item.link) ? item.link : "";
    if (to) {
      setOpen(false);
      router.push(to);
    }
  };

  const readAll = () => {
    const now = new Date().toISOString();
    setItems((list) => list?.map((n) => ({ ...n, read_at: n.read_at ?? now })) ?? null);
    setUnread(0);
    api.markAllNotificationsRead().catch(() => {});
  };

  const label = unread > 0 ? t("web.notifications.unread", { count: unread }) : t("web.notifications.title");
  const shown = items?.filter((n) => !onlyUnread || !n.read_at);
  const count = unread > 99 ? "99+" : unread;

  // The «багангүй» design's bell: a 42px square, a notched panel with three
  // filters, a dot for what is unread, and the way to the full list.
  if (variant === "v2") {
    const list = items?.filter((n) => filter === "all" || (filter === "unread" ? !n.read_at : asksSomething(n)));
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label={label}
            title={label}
            className="relative grid size-[42px] place-items-center rounded-xl border border-line bg-surface text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-[state=open]:border-accent data-[state=open]:bg-accent-soft data-[state=open]:text-accent-subtle-foreground"
          >
            <Bell className="size-[18px]" aria-hidden />
            {unread > 0 && (
              <span
                data-testid="notification-badge"
                aria-hidden
                className="absolute top-[5px] right-[5px] grid h-4 min-w-4 place-items-center rounded-full bg-danger-solid px-[3px] text-[10px] font-bold text-on-danger"
              >
                {count}
              </span>
            )}
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={10}
          aria-label={t("web.notifications.title")}
          className="flex max-h-[min(560px,var(--radix-popover-content-available-height))] w-[400px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[18px] border-line-strong p-0 shadow-[0_24px_56px_rgba(15,23,42,0.22)]"
        >
          <div className="flex items-center gap-2 px-4 pt-3.5 pb-2">
            <b className="text-base text-foreground">{t("web.notifications.title")}</b>
            {unread > 0 && (
              <span className="rounded-full bg-background-muted px-2 py-0.5 font-mono text-xs font-semibold text-subtle">
                {t("web.notifications.n_new", { n: count })}
              </span>
            )}
            {unread > 0 && (
              <button
                type="button"
                onClick={readAll}
                className="ms-auto rounded-lg px-2 py-1.5 text-xs font-bold text-accent outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring"
              >
                {t("web.notifications.mark_all_read")}
              </button>
            )}
          </div>
          <div role="group" className="flex gap-1 border-b border-background-muted px-3 pb-2.5">
            {(["all", "unread", "requests"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
                className={cn(
                  "h-[30px] rounded-full px-2.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  filter === value
                    ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                    : "font-semibold text-muted hover:bg-background-muted",
                )}
              >
                {value === "all"
                  ? t("web.notifications.filter_all")
                  : value === "unread"
                    ? `${t("web.notifications.filter_unread")}${unread ? ` · ${count}` : ""}`
                    : t("web.notifications.filter_requests")}
              </button>
            ))}
          </div>
          <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain p-0">
            {list === undefined ? (
              <li role="status" className="px-4 py-8 text-center text-sm text-subtle">
                {t("web.notifications.loading")}
              </li>
            ) : list.length === 0 ? (
              <li role="status" className="px-4 py-8 text-center text-sm font-semibold text-subtle">
                {filter === "unread" ? t("web.notifications.empty_unread") : t("web.notifications.empty")}
              </li>
            ) : (
              list.map((item) => {
                const [Icon, tone] = lookOf(item);
                const fresh = !item.read_at;
                return (
                  <li key={item.id} className={cn("border-b border-background-muted", fresh && "bg-background-subtle")}>
                    <button
                      type="button"
                      onClick={() => choose(item)}
                      className="flex w-full items-start gap-2.5 px-4 py-3 text-start outline-none hover:bg-background-subtle focus-visible:bg-background-muted"
                    >
                      <span aria-hidden className={cn("mt-4 size-2 shrink-0 rounded-full", fresh ? "bg-accent" : "bg-transparent")} />
                      <span
                        aria-hidden
                        className={cn(
                          `tone-${tone}`,
                          "grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--tone-soft)] text-[var(--tone-ink)]",
                        )}
                      >
                        <Icon className="size-[17px]" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <b className={cn("text-sm text-foreground", fresh ? "font-bold" : "font-medium")}>{item.title}</b>
                        {item.body && (
                          <span className="text-xs text-subtle">
                            {appName?.(item.app) ? `${appName(item.app)} · ` : null}
                            {item.body}
                          </span>
                        )}
                      </span>
                      <RelativeTime date={item.created_at} className="mt-0.5 shrink-0 text-[11px] font-semibold text-subtle" />
                    </button>
                  </li>
                );
              })
            )}
          </ul>
          <div className="bg-background-subtle px-4 py-2.5 text-center">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                router.push("/account/messages/notifications");
              }}
              className="text-[13px] font-bold text-accent"
            >
              {t("web.notifications.see_all")}
            </button>
          </div>
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          className={cn(
            "relative inline-flex size-10 items-center justify-center rounded-[12px] border border-line bg-surface text-muted outline-none",
            "transition-colors duration-[var(--duration-fast)] hover:bg-background-muted hover:text-foreground",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            "tone-blue data-[state=open]:border-[var(--tone-line)] data-[state=open]:bg-[var(--tone-soft)] data-[state=open]:text-accent",
          )}
        >
          <Bell className="size-[18px]" aria-hidden />
          {unread > 0 && (
            <span
              data-testid="notification-badge"
              aria-hidden
              className="absolute -end-[5px] -top-[5px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-surface bg-danger-solid px-1 font-mono text-[10px] font-bold text-on-danger"
            >
              {count}
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        aria-label={t("web.notifications.title")}
        className="flex max-h-[min(560px,var(--radix-popover-content-available-height))] w-[400px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[20px] border-line p-0 shadow-[0_24px_48px_-24px_rgb(15_26_74/0.35)]"
      >
        <div className="flex items-center justify-between px-4 pt-3.5 pb-2.5">
          <span className="flex items-center gap-2">
            <b className="text-base">{t("web.notifications.title")}</b>
            {unread > 0 && (
              <span className="tone-red rounded-full bg-[var(--tone-soft)] px-2 py-px font-mono text-xs font-bold text-[var(--tone-ink)]">
                {count}
              </span>
            )}
          </span>
          {unread > 0 && (
            <button
              type="button"
              onClick={readAll}
              className="rounded-md text-xs font-bold text-accent outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {t("web.notifications.mark_all_read")}
            </button>
          )}
        </div>
        <div className="flex gap-1 px-4 pb-2.5">
          {([false, true] as const).map((value) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={onlyUnread === value}
              onClick={() => setOnlyUnread(value)}
              className={cn(
                "tone-blue h-[30px] rounded-full px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring",
                onlyUnread === value
                  ? "bg-[var(--tone-soft)] font-bold text-[var(--tone-ink)]"
                  : "font-semibold text-muted hover:bg-background-muted",
              )}
            >
              {value ? t("web.notifications.filter_unread") : t("web.notifications.filter_all")}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-line">
          {shown === undefined ? (
            <p role="status" className="px-4 py-8 text-center text-sm text-foreground-muted">
              {t("web.notifications.loading")}
            </p>
          ) : shown.length === 0 ? (
            <div role="status" className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <span className="tone-teal flex size-11 items-center justify-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)]">
                <Check className="size-[18px]" strokeWidth={2.4} aria-hidden />
              </span>
              <b className="text-sm">{onlyUnread ? t("web.notifications.empty_unread") : t("web.notifications.empty")}</b>
            </div>
          ) : (
            shown.map((item) => {
              const [Icon, tone] = lookOf(item);
              const fresh = !item.read_at;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => choose(item)}
                  className={cn(
                    "grid w-full grid-cols-[38px_minmax(0,1fr)_8px] items-start gap-3 border-b border-line px-4 py-3 text-start outline-none last:border-b-0 hover:bg-background-muted focus-visible:bg-background-muted",
                    fresh ? "bg-background-subtle" : "bg-surface",
                  )}
                >
                  <span
                    className={cn(
                      `tone-${tone}`,
                      "flex size-[38px] items-center justify-center rounded-[12px] bg-[var(--tone-soft)] text-[var(--tone-fg)]",
                    )}
                  >
                    <Icon className="size-[17px]" aria-hidden />
                  </span>
                  <span className="flex min-w-0 flex-col gap-[3px]">
                    <span className={cn("text-sm leading-[1.35] text-foreground", fresh ? "font-extrabold" : "font-semibold")}>
                      {item.title}
                    </span>
                    {item.body && <span className="line-clamp-2 text-xs leading-[1.45] text-foreground-muted">{item.body}</span>}
                    <span className="text-[11px] font-semibold text-foreground-subtle">
                      {/* A module id is not a name: an app the rail does not know is left out. */}
                      {appName?.(item.app) ? `${appName(item.app)} · ` : null}
                      <RelativeTime date={item.created_at} />
                    </span>
                  </span>
                  <span aria-hidden className={cn("mt-1.5 size-2 rounded-full", fresh ? "bg-accent" : "bg-transparent")} />
                </button>
              );
            })
          )}
        </div>
        <div className="border-t border-line bg-background-subtle px-4 py-2.5 text-center">
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              router.push("/account/messages/notifications");
            }}
            className="text-[13px] font-bold text-accent"
          >
            {t("web.notifications.see_all")}
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
