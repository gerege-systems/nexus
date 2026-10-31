"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's Inbox, «Хүсэлт»'s first tab (app/(account)/account/requests):
// one list of everything that asks something of them, newest first — in an
// organisation the people waiting to join (for whoever may let them in), and
// every notification that asks (shared/notification-asks, GET
// /me/notifications). No tab per app: each row says itself where it came from
// — the organisation that sent it and the app it came through — and opens
// where it is answered (docs/REQUESTS.md), in the one table (./request-table).
// What only tells them is the bell's.

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button, Skeleton } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { RequestTable, type RequestRow } from "./request-table";

type JoinRequest = Awaited<ReturnType<typeof api.getJoinRequests>>["requests"][number];

// A link on this site only: a notification's link is never somewhere else (nexus.Notification.Link).
const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");

export function Inbox() {
  const { t } = useI18n();
  const router = useRouter();
  const { can, me } = useAccess();
  const mayDecide = can("join_requests.manage");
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
  // The apps' names, by id: the menu names each app it draws.
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const appName = (id: string) => menus.data.find((m) => m.app_id === id && m.app_name)?.app_name || t("web.services.platform");

  const decide = async (id: string, accept: boolean) => {
    try {
      await api.decideJoinRequest(id, accept);
      joins.setData((list) => list.filter((request) => request.id !== id));
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };
  const open = (item: MyNotification) => {
    if (!item.read_at) {
      const at = new Date().toISOString();
      page.setData((current) =>
        current ? { ...current, items: current.items.map((n) => (n.id === item.id ? { ...n, read_at: at } : n)) } : current,
      );
      api.markNotificationRead(item.id).catch(() => {});
    }
    if (item.link && isSitePath(item.link)) router.push(item.link);
  };
  const waiting = { label: t("web.inbox.state.pending"), tone: "tone-amber" };

  const rows: RequestRow[] = [
    ...(mayDecide ? joins.data : []).map((request) => ({
      key: `join:${request.id}`,
      at: request.created_at,
      title: t("web.inbox.join_ask"),
      detail: request.message || request.email,
      party: request.name || request.email,
      app: me?.tenant_name || t("web.services.platform"),
      state: waiting,
      bucket: "pending",
      actions: (
        <span className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => void decide(request.id, false)}>
            {t("core.dashboard.v2.decline")}
          </Button>
          <Button size="sm" onClick={() => void decide(request.id, true)}>
            {t("core.dashboard.v2.approve")}
          </Button>
        </span>
      ),
    })),
    ...(page.data?.items ?? []).filter(asksSomething).map((item) => ({
      key: item.id,
      at: item.created_at,
      title: item.title,
      detail: item.body,
      party: item.sender || appName(item.app),
      app: appName(item.app),
      state: item.read_at ? { label: t("web.inbox.state.seen"), tone: "tone-slate" } : waiting,
      bucket: item.read_at ? "seen" : "pending",
      open: () => open(item),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div className="flex w-full flex-col gap-4">
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}
      {page.data === null ? (
        <Skeleton variant="card" className="h-64" />
      ) : (
        <RequestTable
          rows={rows}
          partyLabel={t("web.requests.col.from")}
          empty={t("web.inbox.none")}
          filters={[
            { key: "pending", label: t("web.inbox.state.pending") },
            { key: "seen", label: t("web.inbox.state.seen") },
            { key: "all", label: t("web.services.all") },
          ]}
        />
      )}
    </div>
  );
}
