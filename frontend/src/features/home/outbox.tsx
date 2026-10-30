"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Илгээсэн» (Outbox), beside the Inbox in either workspace: what the person
// asked of others — the organisations they asked to join (GET /me/items, a
// home's own record, which an organisation's session does not see, so there it
// is empty) — and «Хүсэлт гаргах», the kinds of request the installed apps take
// (./new-request). An app's own outbox is a tab here (MenuDefinition.Place
// "outbox", ./app-place): an app has no Outbox of its own.

import { useState } from "react";
import { Plus, Send } from "lucide-react";

import { Button, RelativeTime, cn } from "@gerege-systems/ui";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { PageHeader } from "@/shell/page-header";
import { PhoneSubTabs } from "@/shared/phone-ui";
import { AskToJoinDialog } from "@/features/profile/organisations-section";
import { isHome } from "@/shell/workspace-kind.mjs";
import { AppPlace, placeTabs } from "./app-place";
import { NewRequestDialog } from "./new-request";

type SentItem = Awaited<ReturnType<typeof api.getMyItems>>["items"][number];

// A sent request's state, as text and tone (backend person.Status*).
const STATE: Record<string, { label: TranslationKey; tone: string }> = {
  PENDING: { label: "web.inbox.state.pending", tone: "tone-amber" },
  ACCEPTED: { label: "web.inbox.state.accepted", tone: "tone-teal" },
  DECLINED: { label: "web.inbox.state.declined", tone: "tone-red" },
};

export function Outbox() {
  const { t } = useI18n();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const [choosing, setChoosing] = useState(false);
  const [asking, setAsking] = useState(false);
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
      <PageHeader
        icon={<Send className="size-6 text-accent" aria-hidden />}
        title={t("web.inbox.sent")}
        subtitle={t("web.inbox.sent_sub")}
        actions={
          <Button leadingIcon={<Plus />} onClick={() => setChoosing(true)}>
            {t("web.inbox.new")}
          </Button>
        }
      />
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
      {choosing ? (
        <NewRequestDialog
          home={home}
          onClose={() => setChoosing(false)}
          onAskToJoin={() => {
            setChoosing(false);
            setAsking(true);
          }}
        />
      ) : null}
      {asking ? <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => void sent.reload()} /> : null}
    </div>
  );
}
