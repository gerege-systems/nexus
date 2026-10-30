"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's Inbox, in either workspace, as two tabs. «Хүсэлт»: what asks
// something of them — in an organisation the people waiting to join (for
// whoever may let them in), and every notification that asks (shared/notification-asks).
// «Мэдэгдэл»: what only tells them, by app or only what is unread, a page at a
// time. In a home a third, «Илгээсэн»: what the person asked of others — the
// organisations they asked to join (GET /me/items, a home's own record, which
// an organisation's session does not see) — and the way to ask one. The
// notifications are GET /me/notifications, the bell's list, drawn in the
// home's notifications card (./cards).

import { useMemo, useState } from "react";
import { Inbox as InboxIcon, Send, UserPlus } from "lucide-react";

import { Button, RelativeTime, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { PhoneSubTabs } from "@/shared/phone-ui";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { PageHeader } from "@/shell/page-header";
import { AskToJoinDialog } from "@/features/profile/organisations-section";
import { isHome } from "@/shell/workspace-kind.mjs";
import { NotificationsCard } from "./cards";

type JoinRequest = Awaited<ReturnType<typeof api.getJoinRequests>>["requests"][number];
type SentItem = Awaited<ReturnType<typeof api.getMyItems>>["items"][number];

// A sent request's state, as text and tone (backend person.Status*).
const STATE: Record<string, { label: TranslationKey; tone: string }> = {
  PENDING: { label: "web.inbox.state.pending", tone: "tone-amber" },
  ACCEPTED: { label: "web.inbox.state.accepted", tone: "tone-teal" },
  DECLINED: { label: "web.inbox.state.declined", tone: "tone-red" },
};

export function Inbox() {
  const { t } = useI18n();
  const { can, me } = useAccess();
  const mayDecide = can("join_requests.manage");
  const home = isHome({ kind: me?.workspace_kind });
  const [tab, setTab] = useState<"requests" | "notifications" | "sent">("requests");
  const [asking, setAsking] = useState(false);
  // What the person asked of others: a home's own record.
  const sent = useResource(async () => (await api.getMyItems()).items ?? [], { initial: [] as SentItem[] });
  const [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  // The first page; «Цааш үзэх» appends the next ones to it.
  const page = useResource(() => api.getMyNotifications(), {
    initial: null as { items: MyNotification[]; next_cursor?: string } | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  // The people waiting to join, for whoever may let them in (an organisation's admin or manager): anyone
  // else, and a home, is refused, which is no requests.
  const joins = useResource(async () => (await api.getJoinRequests().catch(() => ({ requests: [] as JoinRequest[] }))).requests, {
    initial: [] as JoinRequest[],
  });
  // The apps' names, for the filter: the menu names each app it draws.
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const names = useMemo(
    () =>
      Object.fromEntries(menus.data.filter((m) => m.app_id && m.app_name).map((m) => [m.app_id!, m.app_name!])) as Record<string, string>,
    [menus.data],
  );

  const items = page.data?.items ?? null;
  const cursor = page.data?.next_cursor ?? "";
  const more = async () => {
    setLoading(true);
    try {
      const next = await api.getMyNotifications(cursor);
      page.setData((current) => ({ items: [...(current?.items ?? []), ...next.items], next_cursor: next.next_cursor }));
    } catch (error) {
      setFailure(describeError(error, t));
    } finally {
      setLoading(false);
    }
  };
  const decide = async (id: string, accept: boolean) => {
    try {
      await api.decideJoinRequest(id, accept);
      joins.setData((list) => list.filter((request) => request.id !== id));
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };
  const onItems = (update: (items: MyNotification[]) => MyNotification[]) =>
    page.setData((current) => (current ? { ...current, items: update(current.items) } : current));

  const asks = (items ?? []).filter(asksSomething);
  const telling = (items ?? []).filter((item) => !asksSomething(item));
  const apps = [...new Set(telling.map((item) => item.app).filter(Boolean))];
  const shown = telling.filter((item) => (filter === "all" ? true : filter === "unread" ? !item.read_at : item.app === filter));
  const options = [
    { key: "all", label: t("core.dashboard.kind.all"), n: telling.length },
    { key: "unread", label: t("web.inbox.unread"), n: telling.filter((item) => !item.read_at).length },
    ...apps.map((app) => ({ key: app, label: names[app] || app, n: telling.filter((item) => item.app === app).length })),
  ];
  const waiting = mayDecide ? joins.data : [];
  const requestCount = waiting.length + asks.filter((item) => !item.read_at).length;
  const noticeCount = telling.filter((item) => !item.read_at).length;
  const count = (n: number) => (n > 0 ? ` · ${n}` : "");

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        icon={<InboxIcon className="size-6 text-accent" aria-hidden />}
        title={t("web.inbox.title")}
        subtitle={t("web.inbox.sub")}
      />
      <div className={cn("w-full", home ? "max-w-md" : "max-w-sm")}>
        <PhoneSubTabs
          label={t("web.inbox.title")}
          items={[
            {
              key: "requests",
              label: t("web.inbox.requests") + count(requestCount),
              on: tab === "requests",
              onClick: () => setTab("requests"),
            },
            {
              key: "notifications",
              label: t("web.notifications.title") + count(noticeCount),
              on: tab === "notifications",
              onClick: () => setTab("notifications"),
            },
            ...(home ? [{ key: "sent", label: t("web.inbox.sent"), on: tab === "sent", onClick: () => setTab("sent") }] : []),
          ]}
        />
      </div>
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}

      {items === null ? (
        <Skeleton variant="card" className="h-64" />
      ) : tab === "sent" ? (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
            <span
              aria-hidden
              className="tone-violet grid size-[34px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4"
            >
              <Send />
            </span>
            <h2 className="m-0 flex-1 text-base font-bold text-foreground">{t("me.view.requests_title")}</h2>
            <Button size="sm" leadingIcon={<UserPlus />} onClick={() => setAsking(true)}>
              {t("me.view.ask_title")}
            </Button>
          </div>
          {sent.data.length === 0 ? (
            <p className="m-0 px-5 py-9 text-center text-sm text-subtle">{t("web.inbox.no_sent")}</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {sent.data.map((item) => {
                const state = STATE[item.status];
                return (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 first:border-t-0">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="truncate text-sm text-foreground">{item.provider || "—"}</b>
                      <span className="truncate text-xs text-subtle">
                        {item.code === "join_request" ? t("web.inbox.join_ask") : item.code}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 rounded-full bg-[var(--tone-soft)] px-2.5 py-1 text-xs font-bold text-[var(--tone-ink)]",
                        state?.tone ?? "tone-slate",
                      )}
                    >
                      {state ? t(state.label) : item.status}
                    </span>
                    <RelativeTime date={item.updated_at} className="shrink-0 text-xs text-subtle" />
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : tab === "requests" ? (
        <>
          {waiting.length ? (
            <section className="overflow-hidden rounded-3xl border border-line bg-surface">
              <h2 className="m-0 flex items-center gap-2.5 border-b border-line px-5 py-4 text-base font-bold text-foreground">
                <span
                  aria-hidden
                  className="tone-blue grid size-[34px] place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-4"
                >
                  <UserPlus />
                </span>
                {t("web.inbox.join_requests")}
                <span className="rounded-full bg-background-muted px-2 py-0.5 font-mono text-[11px] font-bold text-muted">
                  {waiting.length}
                </span>
              </h2>
              <ul className="m-0 list-none p-0">
                {waiting.map((request) => (
                  <li key={request.id} className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-3 first:border-t-0">
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <b className="truncate text-sm text-foreground">{request.name || request.email}</b>
                      <span className="truncate text-xs text-subtle">
                        {request.email}
                        {request.message ? ` · ${request.message}` : ""}
                      </span>
                    </span>
                    <RelativeTime date={request.created_at} className="shrink-0 text-xs text-subtle" />
                    <span className="flex shrink-0 gap-2">
                      <Button size="sm" variant="outline" onClick={() => void decide(request.id, false)}>
                        {t("core.dashboard.v2.decline")}
                      </Button>
                      <Button size="sm" onClick={() => void decide(request.id, true)}>
                        {t("core.dashboard.v2.approve")}
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          {asks.length || !waiting.length ? (
            <NotificationsCard title={t("web.inbox.requests")} items={asks} full onItems={onItems} />
          ) : null}
        </>
      ) : (
        <>
          <nav
            aria-label={t("web.notifications.title")}
            className="flex w-max max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1 [scrollbar-width:none]"
          >
            {options.map((option) => (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm whitespace-nowrap",
                  filter === option.key
                    ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                    : "font-semibold text-muted hover:text-foreground",
                )}
              >
                {option.label}
                <span className="font-mono text-[11px] opacity-70">{option.n}</span>
              </button>
            ))}
          </nav>
          <NotificationsCard items={shown} full onItems={onItems} />
          {cursor ? (
            <Button variant="outline" className="self-center" loading={loading} onClick={() => void more()}>
              {t("web.inbox.more")}
            </Button>
          ) : null}
        </>
      )}
      {asking ? <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => void sent.reload()} /> : null}
    </div>
  );
}
