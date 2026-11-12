"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Илгээсэн» (Outbox), «Хүсэлт»'s second tab: what this workspace asked of
// others (docs/REQUESTS.md). In a home, the person's own requests — the copy
// each app or the platform publishes to them (GET /me/items) — saying who has
// it and where it stands. In an organisation, what the organisation asked of
// citizens (GET /admin/access/requests/outbox) — whom, and whether they have
// seen it. One table (shared/request-table), no tab per app; a request is made from
// «Үйлчилгээ» (./services).

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { RequestTable, appLabel, requestFilters, requestState, requestTitle, type RequestRow } from "@/shared/request-table";

export function Outbox() {
  const { t } = useI18n();
  const { me, can } = useAccess();
  const router = useRouter();
  const home = isHome({ kind: me?.workspace_kind });
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const appName = (id: string) => appLabel(id, menus.data, t);

  const rows = useResource(
    async (): Promise<RequestRow[]> => {
      if (home) {
        const [{ items }, kinds] = await Promise.all([
          api.getMyItems().catch(() => ({ items: [] })),
          api.getRequestKinds().catch(() => []),
        ]);
        return (items ?? []).map((item) => ({
          key: item.id,
          at: item.updated_at,
          title: requestTitle(item.code, t, kinds),
          // What the organisation told them, when it told them something.
          detail: item.answer || undefined,
          party: item.provider || "—",
          app: item.source_app,
          ...requestState(item.status, t),
          // Its app's page for it, where the citizen reads it (nexus.PersonItem.Screen).
          open: item.screen && item.screen.startsWith("/") && !item.screen.startsWith("//") ? () => router.push(item.screen!) : undefined,
        }));
      }
      if (!can("join_requests.manage")) return [];
      const { requests } = await api.getOrgRequests("outbox").catch(() => ({ requests: [] }));
      return requests.map((r) => ({
        key: r.id,
        at: r.at,
        title: r.title,
        party: r.party || r.party_email,
        app: r.app,
        ...requestState(r.status, t),
      }));
    },
    { initial: [] },
  );

  // Whose they are is known once the session is: read again when it is, or the workspace moves.
  const { reload } = rows;
  const mayRead = can("join_requests.manage");
  useEffect(() => void reload(), [home, mayRead, reload]);

  return (
    <RequestTable
      rows={rows.data.map((row) => ({ ...row, app: appName(row.app) }))}
      partyLabel={t("web.requests.col.to")}
      empty={t("web.inbox.no_sent")}
      filters={requestFilters(t)}
      home={home}
      progress
    />
  );
}
