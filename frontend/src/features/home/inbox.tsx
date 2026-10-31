"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's Inbox, «Хүсэлт»'s first tab (app/(account)/account/requests):
// what asks something of them — in an organisation the people waiting to join
// (for whoever may let them in), and every notification that asks
// (shared/notification-asks), from GET /me/notifications drawn in the home's
// notifications card (./cards). What only tells them is the bell's, not here.
// What the person asked of others is the Outbox beside it (./outbox). After
// them, a tab for each app that puts its own inbox here (MenuDefinition.Place
// "inbox", ./app-place): an app has no Inbox of its own.

import { useState } from "react";
import { UserPlus } from "lucide-react";

import { Button, RelativeTime, Skeleton } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { PhoneSubTabs } from "@/shared/phone-ui";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { AppPlace, placeTabs } from "./app-place";
import { NotificationsCard } from "./cards";

type JoinRequest = Awaited<ReturnType<typeof api.getJoinRequests>>["requests"][number];

export function Inbox() {
  const { t } = useI18n();
  const { can } = useAccess();
  const mayDecide = can("join_requests.manage");
  const [tab, setTab] = useState<string>("requests");
  const [failure, setFailure] = useState("");
  const page = useResource(() => api.getMyNotifications(), {
    initial: null as { items: MyNotification[]; next_cursor?: string } | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  // The people waiting to join, for whoever may let them in (an organisation's admin or manager): anyone
  // else, and a home, is refused, which is no requests.
  const joins = useResource(async () => (await api.getJoinRequests().catch(() => ({ requests: [] as JoinRequest[] }))).requests, {
    initial: [] as JoinRequest[],
  });
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });

  const items = page.data?.items ?? null;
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
  const waiting = mayDecide ? joins.data : [];
  const requestCount = waiting.length + asks.filter((item) => !item.read_at).length;
  const count = (n: number) => (n > 0 ? ` · ${n}` : "");
  // What the installed apps put in the Inbox (MenuDefinition.Place), a tab each.
  const appTabs = placeTabs(menus.data, "inbox");
  const appTab = appTabs.find((app) => app.key === tab);

  return (
    <div className="flex w-full flex-col gap-4">
      {appTabs.length ? (
        <div className="w-full max-w-2xl">
          <PhoneSubTabs
            label={t("web.inbox.title")}
            items={[
              {
                key: "requests",
                label: t("web.inbox.requests") + count(requestCount),
                on: tab === "requests",
                onClick: () => setTab("requests"),
              },
              ...appTabs.map((app) => ({ key: app.key, label: app.label, on: tab === app.key, onClick: () => setTab(app.key) })),
            ]}
          />
        </div>
      ) : null}
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}

      {appTab ? (
        <AppPlace entry={appTab.entry} />
      ) : items === null ? (
        <Skeleton variant="card" className="h-64" />
      ) : (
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
      )}
    </div>
  );
}
