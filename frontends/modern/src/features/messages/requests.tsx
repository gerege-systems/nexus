"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мессеж» › «Хүсэлт» (docs/REQUESTS.md), as Messenger keeps its message requests beside the chats: what others
// asked of this workspace and what it asked of others, in one list, each row saying which way it went.
//
// Asked of it — in a home, every notification that asks something of the person (shared/notification-asks);
// in an organisation, what citizens asked of it through any app (GET /admin/access/requests/inbox), a join
// request or an app's simple decision answered right here, the rest on their app's screen.
// Asked by it — in a home, the copy each app publishes to the person (GET /me/items); in an organisation,
// what it asked of citizens (GET /admin/access/requests/outbox).

import { useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { describeError } from "@/shared/api/error";
import { request } from "@/shared/api/request";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useLive } from "@/shared/live";
import { asksSomething, isSitePath } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { RequestPanel, RequestPartner } from "@/shared/messages-shell";
import { appLabel, requestState, requestTitle, type RequestRow } from "@/shared/request-table";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";

/** A request in «Мессеж»: which way it went, beside what it is. */
export type RequestItem = RequestRow & {
  sent: boolean;
  /** The partner it is with (RequestPanel's app says, RequestPartner): opened in that partner's conversation. */
  partner?: () => Promise<string | null>;
  /** Marks it read where it is opened in place of its own page (in its partner's conversation). */
  seen?: () => void;
};

export function useRequests() {
  const { t } = useI18n();
  const router = useRouter();
  const { can, me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const mayDecide = can("join_requests.manage");
  const [failure, setFailure] = useState("");
  const onError = (error: unknown) => setFailure(describeError(error, t));
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  // The apps' request kinds, so a row reads as its kind's name rather than its code.
  const kinds = useResource(() => api.getRequestKinds().catch(() => []), {
    initial: [] as Awaited<ReturnType<typeof api.getRequestKinds>>,
  });
  const appName = (id: string) => appLabel(id, menus.data, t);

  const asks = useResource(() => (home ? api.getMyNotifications() : Promise.resolve({ items: [] as MyNotification[] })), {
    initial: null as { items: MyNotification[] } | null,
    onError,
  });
  const orgIn = useResource(async () => (!home && mayDecide ? (await api.getOrgRequests("inbox")).requests : []), {
    initial: [] as Awaited<ReturnType<typeof api.getOrgRequests>>["requests"],
    onError,
  });
  const mine = useResource(async () => (home ? ((await api.getMyItems().catch(() => ({ items: [] }))).items ?? []) : []), {
    initial: [] as NonNullable<Awaited<ReturnType<typeof api.getMyItems>>["items"]>,
  });
  const orgOut = useResource(
    async () => (!home && mayDecide ? (await api.getOrgRequests("outbox").catch(() => ({ requests: [] }))).requests : []),
    { initial: [] as Awaited<ReturnType<typeof api.getOrgRequests>>["requests"] },
  );

  // Whose they are is known once the session is: read again when it is, or the workspace moves.
  const reloads = [asks.reload, orgIn.reload, mine.reload, orgOut.reload] as const;
  useEffect(() => {
    for (const reload of reloads) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the reloads are stable; the workspace is what changes
  }, [home, mayDecide]);

  // Asked, answered or withdrawn on either side, the moment it is (shared/live).
  useLive(["notifications", "partners"], () => {
    for (const reload of reloads) void reload();
  });

  const decided = async (call: Promise<unknown>) => {
    try {
      await call;
      await orgIn.reload();
    } catch (error) {
      onError(error);
    }
  };
  const answer = (no: () => Promise<unknown>, yes: () => Promise<unknown>) => (
    <span className="flex gap-2">
      <Button size="sm" variant="outline" onClick={() => void decided(no())}>
        {t("core.dashboard.v2.decline")}
      </Button>
      <Button size="sm" onClick={() => void decided(yes())}>
        {t("core.dashboard.v2.approve")}
      </Button>
    </span>
  );
  // A simple decision, through the app's own API for it (nexus.PersonItem.Decide).
  const byApp = (path: string, status: string) => () =>
    request(path, { base: "", method: "POST", body: JSON.stringify({ status, answer: "" }) });
  // An app's own card for its request (RequestPanel): answered there, it is read.
  const panelOf = useContext(RequestPanel);
  const partnerOf = useContext(RequestPartner);
  const answered = (item: MyNotification) => () => {
    if (!item.read_at) api.markNotificationRead(item.id).catch(() => {});
    void asks.reload();
  };
  const openAsk = (item: MyNotification) => {
    if (!item.read_at) {
      const at = new Date().toISOString();
      asks.setData((page) => (page ? { ...page, items: page.items.map((n) => (n.id === item.id ? { ...n, read_at: at } : n)) } : page));
      api.markNotificationRead(item.id).catch(() => {});
    }
    openNotificationLink(item.link, router.push);
  };

  const rows: RequestItem[] = [
    ...orgIn.data.map((r) => {
      const open = r.status === "PENDING" || r.status === "IN_PROGRESS";
      return {
        key: r.id,
        sent: false,
        open: r.screen && isSitePath(r.screen) ? () => router.push(r.screen!) : undefined,
        at: r.at,
        title: requestTitle(r.code ?? "", t, kinds.data),
        detail: r.answer || r.party_email,
        party: r.party || r.party_email,
        app: appName(r.app),
        ...requestState(r.status, t),
        actions:
          r.decide && open
            ? answer(byApp(r.decide, "DECLINED"), byApp(r.decide, "ACCEPTED"))
            : r.code === "join_request" && r.status === "PENDING" && r.ref
              ? answer(
                  () => api.decideJoinRequest(r.ref!, false),
                  () => api.decideJoinRequest(r.ref!, true),
                )
              : undefined,
      };
    }),
    ...(asks.data?.items ?? []).filter(asksSomething).map((item) => ({
      key: item.id,
      sent: false,
      at: item.created_at,
      title: item.title,
      detail: item.body,
      party: item.sender || appName(item.app),
      app: appName(item.app),
      ...requestState(item.read_at ? "SEEN" : "PENDING", t),
      partner: partnerOf ? () => partnerOf(item) : undefined,
      seen: answered(item),
      ...((): Pick<RequestRow, "panel" | "open"> => {
        const panel = panelOf?.(item, answered(item));
        return panel ? { panel } : { open: () => openAsk(item) };
      })(),
    })),
    ...mine.data.map((item) => ({
      key: item.id,
      sent: true,
      at: item.updated_at,
      title: requestTitle(item.code, t, kinds.data),
      // What the organisation told them, when it told them something.
      detail: item.answer || undefined,
      party: item.provider || "—",
      app: appName(item.source_app),
      ...requestState(item.status, t),
      // Sent and not answered yet, a join request can be taken back; nothing else to do with one sent here.
      actions:
        item.code === "join_request" && item.status === "PENDING" ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => void api.withdrawJoinRequest(item.source_ref).then(() => mine.reload(), onError)}
          >
            {t("web.requests.withdraw")}
          </Button>
        ) : undefined,
    })),
    ...orgOut.data.map((r) => ({
      key: r.id,
      sent: true,
      at: r.at,
      title: r.title,
      party: r.party || r.party_email,
      app: appName(r.app),
      ...requestState(r.status, t),
    })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return { rows, loading: asks.data === null, failure };
}
