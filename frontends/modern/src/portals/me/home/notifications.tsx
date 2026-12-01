"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мэдэгдэл», a tab of «Мессеж»: what the person's apps told them
// (GET /me/notifications) — in a home all of it, in an organisation only what
// that organisation sent (?from=workspace), never another's. The list on the
// left, the one picked on the right (shared/messages-shell).

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck } from "lucide-react";

import { ErrorState } from "@/components/ui/error-state";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { MessagesEmpty, MessagesHead, MessagesShell, rowClass, shortWhen } from "@/shared/messages-shell";
import { isSitePath } from "@/shared/notification-asks";
import { openNotificationLink } from "@/shared/open-notification-link";
import { useAccess } from "@/shell/access";
import { api, type MyNotification } from "@/shell/api";
import { lookOf } from "@/shell/notification-bell";
import { BrowserPush } from "./browser-push";
import { isHome } from "@/shell/workspace-kind.mjs";

function Mark({ item }: { item: MyNotification }) {
  const [Icon, tone] = lookOf(item);
  return (
    <span
      aria-hidden
      className={cn(`tone-${tone}`, "grid size-10 flex-none place-items-center rounded-full bg-[var(--tone-soft)] text-[var(--tone-ink)]")}
    >
      <Icon className="size-[18px]" />
    </span>
  );
}

export function Notifications() {
  const { t } = useI18n();
  const router = useRouter();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const list = useResource(() => (me ? api.getMyNotifications("", !home) : Promise.resolve(null)), {
    initial: null as { items: MyNotification[] } | null,
  });
  // Whose they are is known once the session is.
  const reload = list.reload;
  useEffect(() => {
    void reload();
  }, [me, reload]);
  if (list.failed) return <ErrorState variant="generic" onRetry={() => void list.reload()} />;
  if (!list.data) return <Skeleton variant="card" className="h-64" />;

  const items = list.data.items;
  const setItems = (update: (items: MyNotification[]) => MyNotification[]) =>
    list.setData((page) => page && { ...page, items: update(page.items) });
  const needle = query.trim().toLowerCase();
  const shown = items.filter((n) => !needle || `${n.title} ${n.body ?? ""} ${n.sender ?? ""}`.toLowerCase().includes(needle));
  const open = items.find((n) => n.id === picked);
  const pick = (n: MyNotification) => {
    setPicked(n.id);
    if (!n.read_at) {
      const at = new Date().toISOString();
      setItems((all) => all.map((x) => (x.id === n.id ? { ...x, read_at: at } : x)));
      api.markNotificationRead(n.id).catch(() => {});
    }
  };
  const readAll = () => {
    const at = new Date().toISOString();
    setItems((all) => all.map((x) => ({ ...x, read_at: x.read_at ?? at })));
    api.markAllNotificationsRead().catch(() => {});
  };

  return (
    <MessagesShell
      label={t("web.notifications.title")}
      search={query}
      onSearch={setQuery}
      showDetail={!!open}
      action={
        <>
          <BrowserPush />
          <button
            type="button"
            onClick={readAll}
            aria-label={t("web.notifications.mark_all_read")}
            title={t("web.notifications.mark_all_read")}
            className="grid size-11 flex-none place-items-center rounded-[10px] border border-line bg-surface text-muted hover:text-foreground"
          >
            <CheckCheck className="size-[18px]" aria-hidden />
          </button>
        </>
      }
      list={
        shown.length === 0 ? (
          <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("home.notifications.none_t")}</p>
        ) : (
          shown.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => pick(n)}
              aria-current={n.id === picked || undefined}
              className={cn(rowClass(n.id === picked), "items-start")}
            >
              <Mark item={n} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate text-sm font-semibold">{n.sender || n.title}</b>
                  <span className="flex-none text-xs text-subtle">{shortWhen(n.created_at)}</span>
                </span>
                {n.sender ? <span className="truncate text-[13px] text-muted">{n.title}</span> : null}
                {n.body ? <span className="truncate text-xs text-subtle">{n.body}</span> : null}
              </span>
              <span aria-hidden className={cn("mt-1.5 size-2 flex-none rounded-full", n.read_at ? "bg-transparent" : "bg-accent")} />
            </button>
          ))
        )
      }
      detail={
        open ? (
          <>
            <MessagesHead
              mark={<Mark item={open} />}
              title={open.title}
              sub={
                <>
                  {open.sender ? `${open.sender} · ` : ""}
                  <RelativeTime date={open.created_at} />
                </>
              }
              onBack={() => setPicked("")}
            />
            <div className="min-h-0 flex-1 overflow-y-auto bg-background-subtle p-7">
              <div className="flex max-w-[600px] flex-col gap-5">
                <div className="flex flex-col gap-3 rounded-[14px] border border-line bg-surface p-6">
                  <p className="m-0 text-lg leading-normal font-semibold text-foreground">{open.title}</p>
                  {open.body ? <p className="m-0 text-sm leading-relaxed whitespace-pre-wrap text-muted">{open.body}</p> : null}
                </div>
                {open.link && isSitePath(open.link) ? (
                  <div>
                    <button
                      type="button"
                      onClick={() => openNotificationLink(open.link, router.push)}
                      className="h-12 rounded-xl bg-accent px-6 text-[15px] font-semibold text-on-accent hover:opacity-90"
                    >
                      {t("web.requests.open")}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <MessagesEmpty icon={<Bell />} title={t("web.notifications.pick")} />
        )
      }
    />
  );
}
