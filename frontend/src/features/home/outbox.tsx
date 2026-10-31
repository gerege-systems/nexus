"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Илгээсэн» (Outbox), «Хүсэлт»'s second tab beside the Inbox, in either
// workspace: everything the person asked of others, newest first — each one's
// copy an app or the platform publishes to them (GET /me/items, nexus.PersonFeed),
// saying who has it, through which app, where it stands and what they
// answered (docs/REQUESTS.md). One table (./request-table), no tab per app. A
// request is made from «Үйлчилгээ» (./services).

import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { api } from "@/shell/api";
import { RequestTable, type RequestRow } from "./request-table";

type SentItem = Awaited<ReturnType<typeof api.getMyItems>>["items"][number];

// A sent request's state, as text, tone and the filter it falls under: the
// states both sides share (backend nexus.Request*). Another word is shown as it is.
const STATE: Record<string, { label: TranslationKey; tone: string; bucket: string }> = {
  PENDING: { label: "web.inbox.state.pending", tone: "tone-amber", bucket: "pending" },
  IN_PROGRESS: { label: "web.inbox.state.in_progress", tone: "tone-blue", bucket: "pending" },
  ACCEPTED: { label: "web.inbox.state.accepted", tone: "tone-teal", bucket: "done" },
  DONE: { label: "web.inbox.state.done", tone: "tone-teal", bucket: "done" },
  DECLINED: { label: "web.inbox.state.declined", tone: "tone-red", bucket: "declined" },
  CANCELLED: { label: "web.inbox.state.cancelled", tone: "tone-slate", bucket: "declined" },
};

// The platform's own requests come from the core, not an installed app.
const CORE = "io.gerege.nexus.core";

export function Outbox() {
  const { t } = useI18n();
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const sent = useResource(async () => (await api.getMyItems().catch(() => ({ items: [] as SentItem[] }))).items ?? [], {
    initial: [] as SentItem[],
  });
  const appName = (id: string) =>
    (id !== CORE && menus.data.find((m) => m.app_id === id && m.app_name)?.app_name) || t("web.services.platform");

  const rows: RequestRow[] = sent.data.map((item) => {
    const state = STATE[item.status];
    return {
      key: item.id,
      at: item.updated_at,
      title: item.code === "join_request" ? t("web.inbox.join_ask") : item.code,
      // What the organisation told them, when it told them something.
      detail: item.answer || undefined,
      party: item.provider || "—",
      app: appName(item.source_app),
      state: state ? { label: t(state.label), tone: state.tone } : { label: item.status, tone: "tone-slate" },
      bucket: state?.bucket ?? "pending",
    };
  });

  return (
    <RequestTable
      rows={rows}
      partyLabel={t("web.requests.col.to")}
      empty={t("web.inbox.no_sent")}
      filters={[
        { key: "pending", label: t("web.inbox.state.pending") },
        { key: "done", label: t("web.requests.state.done") },
        { key: "declined", label: t("web.inbox.state.declined") },
        { key: "all", label: t("web.services.all") },
      ]}
    />
  );
}
