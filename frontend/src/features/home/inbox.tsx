"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Ирсэн» (Inbox), «Хүсэлт»'s first tab: what others asked of this workspace
// (docs/REQUESTS.md). In a home, every notification that asks something of the
// person (shared/notification-asks), from the organisation that sent it. In an
// organisation, what citizens asked of it through any app (GET
// /admin/access/requests/inbox) — a join request answered right here, the
// rest where their app answers them. One table (shared/request-table), no tab per
// app: each row says where it came from. What only tells is the bell's.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button, Skeleton } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { asksSomething, isSitePath } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { RequestTable, appLabel, requestFilters, requestState, requestTitle, type RequestRow } from "@/shared/request-table";

export function Inbox() {
  const { t } = useI18n();
  const router = useRouter();
  const { can, me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const mayDecide = can("join_requests.manage");
  const [failure, setFailure] = useState("");
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  // The apps' request kinds, so a row reads as its kind's name rather than its code.
  const kinds = useResource(() => api.getRequestKinds().catch(() => []), {
    initial: [] as Awaited<ReturnType<typeof api.getRequestKinds>>,
  });
  const appName = (id: string) => appLabel(id, menus.data, t);

  // A home's: the asks on the person's bell.
  const page = useResource(() => (home ? api.getMyNotifications() : Promise.resolve({ items: [] as MyNotification[] })), {
    initial: null as { items: MyNotification[]; next_cursor?: string } | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  // An organisation's: what citizens asked of it, for whoever answers its requests.
  const org = useResource(async () => (!home && mayDecide ? (await api.getOrgRequests("inbox")).requests : []), {
    initial: [] as Awaited<ReturnType<typeof api.getOrgRequests>>["requests"],
    onError: (error) => setFailure(describeError(error, t)),
  });

  // Whose they are is known once the session is: read again when it is, or the workspace moves.
  const reloadPage = page.reload;
  const reloadOrg = org.reload;
  useEffect(() => {
    void reloadPage();
    void reloadOrg();
  }, [home, mayDecide, reloadPage, reloadOrg]);

  const decide = async (id: string, accept: boolean) => {
    try {
      await api.decideJoinRequest(id, accept);
      await org.reload();
    } catch (error) {
      setFailure(describeError(error, t));
    }
  };
  // A simple decision, through the app's own API for it.
  const decideByApp = async (path: string, status: string) => {
    try {
      await request(path, { base: "", method: "POST", body: JSON.stringify({ status, answer: "" }) });
      await org.reload();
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
    openNotificationLink(item.link, router.push);
  };

  const rows: RequestRow[] = [
    ...org.data.map((r) => ({
      key: r.id,
      // Each opens on its app's page for it (nexus.PersonItem.Screen).
      open: r.screen && isSitePath(r.screen) ? () => router.push(r.screen!) : undefined,
      at: r.at,
      title: requestTitle(r.code ?? "", t, kinds.data),
      detail: r.answer || r.party_email,
      party: r.party || r.party_email,
      app: appName(r.app),
      ...requestState(r.status, t),
      // A join request is decided here, and so is any request whose app takes a simple
      // decision (nexus.PersonItem.Decide); the rest on their screen.
      actions:
        r.decide && (r.status === "PENDING" || r.status === "IN_PROGRESS") ? (
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => void decideByApp(r.decide!, "DECLINED")}>
              {t("core.dashboard.v2.decline")}
            </Button>
            <Button size="sm" onClick={() => void decideByApp(r.decide!, "ACCEPTED")}>
              {t("core.dashboard.v2.approve")}
            </Button>
          </span>
        ) : r.code === "join_request" && r.status === "PENDING" && r.ref ? (
          <span className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => void decide(r.ref!, false)}>
              {t("core.dashboard.v2.decline")}
            </Button>
            <Button size="sm" onClick={() => void decide(r.ref!, true)}>
              {t("core.dashboard.v2.approve")}
            </Button>
          </span>
        ) : undefined,
    })),
    ...(page.data?.items ?? []).filter(asksSomething).map((item) => ({
      key: item.id,
      at: item.created_at,
      title: item.title,
      detail: item.body,
      party: item.sender || appName(item.app),
      app: appName(item.app),
      ...requestState(item.read_at ? "SEEN" : "PENDING", t),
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
          filters={requestFilters(t)}
          home={home}
        />
      )}
    </div>
  );
}
