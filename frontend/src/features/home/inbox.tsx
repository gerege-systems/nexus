"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The person's Inbox, in either workspace: what every app told them (GET
// /me/notifications, the bell's list), all of it a page at a time, by app or
// only what is unread, in the home's notifications card (./cards).

import { useMemo, useState } from "react";

import { Button, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { api, type MyNotification } from "@/shell/api";
import { PageHeader } from "@/shell/page-header";
import { Inbox as InboxIcon } from "lucide-react";
import { NotificationsCard } from "./cards";

export function Inbox() {
  const { t } = useI18n();
  const [failure, setFailure] = useState("");
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  // The first page; «Цааш үзэх» appends the next ones to it.
  const page = useResource(() => api.getMyNotifications(), {
    initial: null as { items: MyNotification[]; next_cursor?: string } | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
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
  // The apps' names, for the filter: the menu names each app it draws.
  const menus = useResource(() => api.getMenus(), { initial: [] as Awaited<ReturnType<typeof api.getMenus>> });
  const names = useMemo(
    () =>
      Object.fromEntries(menus.data.filter((m) => m.app_id && m.app_name).map((m) => [m.app_id!, m.app_name!])) as Record<string, string>,
    [menus.data],
  );

  const apps = useMemo(() => [...new Set((items ?? []).map((item) => item.app).filter(Boolean))], [items]);
  const unread = (items ?? []).filter((item) => !item.read_at).length;
  const shown = (items ?? []).filter((item) => (filter === "all" ? true : filter === "unread" ? !item.read_at : item.app === filter));
  const options = [
    { key: "all", label: t("core.dashboard.kind.all"), n: items?.length ?? 0 },
    { key: "unread", label: t("web.inbox.unread"), n: unread },
    ...apps.map((app) => ({ key: app, label: names[app] || app, n: (items ?? []).filter((item) => item.app === app).length })),
  ];

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        icon={<InboxIcon className="size-6 text-accent" aria-hidden />}
        title={t("web.inbox.title")}
        subtitle={t("web.inbox.sub")}
      />
      <nav
        aria-label={t("web.inbox.title")}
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
      {failure ? (
        <p role="alert" className="rounded-lg border border-danger-border bg-danger-soft px-3 py-2 text-sm text-danger">
          {failure}
        </p>
      ) : null}
      {items === null ? (
        <Skeleton variant="card" className="h-64" />
      ) : (
        <NotificationsCard
          items={shown}
          full
          onItems={(update) => page.setData((current) => (current ? { ...current, items: update(current.items) } : current))}
        />
      )}
      {cursor ? (
        <Button variant="outline" className="self-center" loading={loading} onClick={() => void more()}>
          {t("web.inbox.more")}
        </Button>
      ) : null}
    </div>
  );
}
