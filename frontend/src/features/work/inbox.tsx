"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Bot } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { api, type MyNotification } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import { asksSomething } from "@/shared/notification-asks";
import { ui } from "./screen";

type Filter = "mine" | "all" | "done";
// A link on this site only: a notification's link is never somewhere else (nexus.Notification.Link).
const isSitePath = (link: string) => link.startsWith("/") && !link.startsWith("//") && !link.includes("\\");

/**
 * «Ирсэн хүсэлт» (/work/inbox): what asks something of the person — to join,
 * to accept, to sign — as a list and the one open beside it. Each is decided
 * where its app decides it («Нээх»), or handed to the assistant as a task.
 * «Миний шийдэх» is what has not been opened yet; «Шийдсэн» what has.
 */
export function WorkInbox() {
  const { t } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<MyNotification[] | null>(null);
  const [filter, setFilter] = useState<Filter>("mine");
  const [openID, setOpenID] = useState("");

  useEffect(() => {
    api
      .getMyNotifications()
      .then((page) => setItems(page.items.filter(asksSomething)))
      .catch(() => setItems([]));
  }, []);

  const list = (items || []).filter((item) => filter === "all" || (filter === "mine" ? !item.read_at : !!item.read_at));
  const open = list.find((item) => item.id === openID) || list[0];
  const from = (item: MyNotification) => item.sender || item.app;

  const decide = (item: MyNotification) => {
    if (!item.read_at) {
      api.markNotificationRead(item.id).catch(() => {});
      setItems((all) => all && all.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n)));
    }
    if (item.link && isSitePath(item.link)) router.push(item.link);
  };
  const delegate = (item: MyNotification) =>
    router.push(`/work?ask=${encodeURIComponent(t("work.inbox.delegate_ask", { title: item.title, from: from(item), body: item.body }))}`);

  return (
    <div className="-mx-4 flex min-h-full flex-wrap sm:-mx-8">
      <section aria-labelledby="inbox-title" className="flex w-full flex-col border-line sm:w-[360px] sm:border-e">
        <div className="flex flex-col gap-3 px-5 pt-6 pb-4">
          <h1 id="inbox-title" className="m-0 text-2xl font-semibold text-foreground">
            {t("work.inbox.title")}
          </h1>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("work.inbox.title")}>
            {(["mine", "all", "done"] as const).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={ui.chip(filter === f)}>
                {t(`work.inbox.filter_${f}`)}
              </button>
            ))}
          </div>
        </div>
        {items && !list.length && <p className="m-0 px-5 text-sm text-subtle">{t("work.inbox.none")}</p>}
        <ul className="m-0 list-none p-0">
          {list.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => setOpenID(item.id)}
                aria-current={open?.id === item.id ? "true" : undefined}
                className={cn(
                  "flex w-full items-start gap-2.5 border-t border-line px-5 py-3 text-start outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
                  open?.id === item.id && "bg-background-muted",
                )}
              >
                <span aria-hidden className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.read_at ? "bg-line-strong" : "bg-warning")} />
                <span className="flex min-w-0 flex-col gap-0.5">
                  <b className="truncate text-sm font-semibold text-foreground">{item.title}</b>
                  <span className="truncate text-xs text-subtle">
                    {from(item)} · {formatMoment(item.created_at)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {open && (
        <article className="flex min-w-0 flex-1 flex-col gap-4 px-5 pt-6 pb-10 sm:px-8">
          <div className="flex flex-col gap-1">
            <span className="text-[13px] text-muted">{from(open)}</span>
            <h2 className="m-0 text-xl font-semibold text-foreground">{open.title}</h2>
            <span className="text-[13px] text-subtle">
              {t("work.inbox.sent", { from: from(open), when: formatMoment(open.created_at) })}
            </span>
          </div>
          {open.body && (
            <p className={cn(ui.card, "m-0 px-4 py-3.5 text-sm leading-relaxed whitespace-pre-wrap text-foreground")}>{open.body}</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {open.link && isSitePath(open.link) && (
              <button type="button" className={ui.primary} onClick={() => decide(open)}>
                {t("work.inbox.open")}
                <ArrowUpRight aria-hidden />
              </button>
            )}
            <button type="button" className={ui.btn} onClick={() => delegate(open)}>
              <Bot aria-hidden />
              {t("work.inbox.delegate")}
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
