"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Илгээсэн» (Outbox), «Хүсэлт»'s second tab beside the Inbox, in either workspace: what the person
// asked of others — the organisations they asked to join (GET /me/items, a
// home's own record, which an organisation's session does not see, so there it
// is empty). A request is made from «Үйлчилгээ» (./services), where every kind
// of request is a service. An app's own outbox is a tab here (MenuDefinition.Place
// "outbox", ./app-place): an app has no Outbox of its own.

import { useState } from "react";

import { RelativeTime, cn } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { api } from "@/shell/api";
import { PhoneSubTabs } from "@/shared/phone-ui";
import { AppPlace, placeTabs } from "./app-place";

type SentItem = Awaited<ReturnType<typeof api.getMyItems>>["items"][number];

// A sent request's state, as text and tone: the states both sides share
// (backend nexus.Request*, docs/REQUESTS.md). Another word is shown as it is.
const STATE: Record<string, { label: TranslationKey; tone: string }> = {
  PENDING: { label: "web.inbox.state.pending", tone: "tone-amber" },
  IN_PROGRESS: { label: "web.inbox.state.in_progress", tone: "tone-blue" },
  ACCEPTED: { label: "web.inbox.state.accepted", tone: "tone-teal" },
  DECLINED: { label: "web.inbox.state.declined", tone: "tone-red" },
  DONE: { label: "web.inbox.state.done", tone: "tone-teal" },
  CANCELLED: { label: "web.inbox.state.cancelled", tone: "tone-slate" },
};

export function Outbox() {
  const { t } = useI18n();
  // What the installed apps put in the Outbox (MenuDefinition.Place "outbox"), a tab each beside the platform's own.
  const [tab, setTab] = useState("sent");
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const appTabs = placeTabs(menus.data, "outbox");
  const appTab = appTabs.find((app) => app.key === tab);
  const sent = useResource(async () => (await api.getMyItems().catch(() => ({ items: [] as SentItem[] }))).items ?? [], {
    initial: [] as SentItem[],
  });

  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-sm text-muted">{t("web.inbox.sent_sub")}</p>
      {appTabs.length ? (
        <div className="w-full max-w-2xl">
          <PhoneSubTabs
            label={t("web.inbox.sent")}
            items={[
              { key: "sent", label: t("web.inbox.sent"), on: !appTab, onClick: () => setTab("sent") },
              ...appTabs.map((app) => ({ key: app.key, label: app.label, on: tab === app.key, onClick: () => setTab(app.key) })),
            ]}
          />
        </div>
      ) : null}
      {appTab ? <AppPlace entry={appTab.entry} /> : null}
      <section hidden={!!appTab} className="overflow-hidden rounded-3xl border border-line bg-surface">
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
                    {/* What the organisation told them, when it told them something. */}
                    {item.answer ? <span className="text-sm text-foreground">{item.answer}</span> : null}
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
    </div>
  );
}
