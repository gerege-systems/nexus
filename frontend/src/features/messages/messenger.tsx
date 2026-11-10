"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Мессеж» (/account/messages): the conversation list beside the open thread,
// picked by ?c=. In a home that is the citizen's threads with organisations; in
// an organisation, its staff conversations and the citizens' threads the person
// may see. On a phone the thread takes the list's place, with a back button.
// The list is asked again every 30 seconds while the tab is visible; what the
// open thread does (read, send, block) is patched into it in place.

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, MessageSquarePlus } from "lucide-react";

import { Alert, Avatar, Button, EmptyState, IconButton, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { usePhone } from "@/shared/hooks/use-phone";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { useTenants } from "@/shell/tenant-choices";
import { initialsOf } from "@/shell/user-menu";
import { isHome } from "@/shell/workspace-kind.mjs";
import { messagesApi, type Conversation } from "./api";
import { NewConversation } from "./new-conversation";
import { Thread } from "./thread";

const PATH = "/account/messages";
const LIST_POLL_MS = 30_000;

/** What a conversation is called, to this reader. */
export function titleOf(c: Conversation, home: boolean, me: string | undefined): string {
  if (c.kind === "org") return home ? c.tenant_name : c.citizen_name || c.title;
  return (
    c.title ||
    (c.members ?? [])
      .filter((m) => m.id !== me)
      .map((m) => m.name)
      .join(", ")
  );
}

export function Messenger() {
  const { t } = useI18n();
  const router = useRouter();
  const search = useSearchParams();
  const openId = search.get("c") ?? "";
  // A notification names the workspace its conversation is read in (&w=, messages.go).
  const wanted = search.get("w") ?? "";
  const { me, can } = useAccess();
  const { switchTo, switching, failed: switchFailed } = useTenants(false);
  const phone = usePhone();
  const home = isHome({ kind: me?.workspace_kind });
  const [failure, setFailure] = useState("");
  const [creating, setCreating] = useState(false);
  const conversations = useResource(() => messagesApi.conversations(), {
    initial: null as Conversation[] | null,
    onError: (error) => setFailure(describeError(error, t)),
  });
  const list = conversations.data;
  const setList = conversations.setData;
  // Quietly: a poll that fails is asked again on the next tick, not shown.
  useEffect(() => {
    const timer = setInterval(() => {
      if (document.hidden) return;
      messagesApi.conversations().then(
        (rows) => {
          setFailure("");
          setList(rows);
        },
        () => undefined,
      );
    }, LIST_POLL_MS);
    return () => clearInterval(timer);
  }, [setList]);
  /** Applies what the open thread changed to its row; a new message moves it to the top. */
  const patch = (id: string, change: Partial<Conversation>) =>
    setList((rows) => {
      const row = rows?.find((r) => r.id === id);
      if (!rows || !row) return rows;
      const next = { ...row, ...change };
      return change.last_message ? [next, ...rows.filter((r) => r !== row)] : rows.map((r) => (r === row ? next : r));
    });

  const select = (id: string) => router.replace(id ? `${PATH}?c=${encodeURIComponent(id)}` : PATH);
  const current = list?.find((c) => c.id === openId);
  // Never switched for them: the page they are on belongs to the workspace they are in.
  const elsewhere = !!openId && !!list && !current && !!wanted && wanted !== me?.tenant_id;
  const start = (
    <Button size="sm" variant="secondary" leadingIcon={<MessageSquarePlus className="size-4" />} onClick={() => setCreating(true)}>
      {t("messages.action.new")}
    </Button>
  );

  return (
    <div
      className={cn(
        "flex w-full overflow-hidden rounded-lg border border-line bg-card",
        // A phone's frame (shell/phone-frame) keeps its header above and 7rem for the floating tab bar
        // below the work area, so the composer stays above the bar; 3rem more is the tabs above (messages/layout.tsx).
        phone ? "h-[calc(100dvh-16rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] min-h-64" : "h-[calc(100dvh-12rem)] min-h-96",
      )}
    >
      <aside className={cn("w-full min-w-0 flex-col border-line sm:flex sm:w-80 sm:shrink-0 sm:border-r", openId ? "hidden" : "flex")}>
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h1 className="text-base font-semibold text-foreground">{t("messages.view.title")}</h1>
          {start}
        </div>
        {failure ? (
          <Alert variant="danger" className="m-4">
            {failure}
          </Alert>
        ) : null}
        <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-0">
          {list === null && !failure
            ? [0, 1, 2].map((i) => (
                <li key={i} className="px-4 py-3">
                  <Skeleton className="h-10 w-full" />
                </li>
              ))
            : null}
          {list?.length === 0 ? (
            <li className="p-4">
              <EmptyState title={t("messages.view.empty")} action={start} />
            </li>
          ) : null}
          {list?.map((c) => {
            const name = titleOf(c, home, me?.id);
            const unread = c.unread > 0 && c.id !== openId;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => select(c.id)}
                  aria-current={c.id === openId || undefined}
                  className={cn(
                    "flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-hover",
                    c.id === openId && "bg-accent-soft",
                  )}
                >
                  <Avatar size="lg" fallback={initialsOf(name)} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className={cn("truncate text-sm text-foreground", unread ? "font-bold" : "font-medium")}>{name}</span>
                      <span className="shrink-0 text-xs text-subtle">{formatMoment(c.last_message?.created_at ?? c.last_message_at)}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cn("truncate text-xs", unread ? "font-semibold text-foreground" : "text-muted")}>
                        {c.last_message?.body ?? ""}
                      </span>
                      {unread ? (
                        <span className="ml-auto size-2 shrink-0 rounded-full bg-accent" aria-label={t("messages.state.unread")} />
                      ) : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>
      <section className={cn("min-w-0 flex-1 flex-col", openId ? "flex" : "hidden sm:flex")}>
        {current && me ? (
          <Thread
            key={current.id}
            conversation={current}
            title={titleOf(current, home, me?.id)}
            me={me.id}
            home={home}
            mayBlock={!home && current.kind === "org" && can("messages.reply")}
            onBack={() => select("")}
            onChange={(change) => patch(current.id, change)}
            onLeft={() => {
              select("");
              setList((rows) => rows?.filter((r) => r.id !== current.id) ?? rows);
            }}
          />
        ) : (
          <>
            {openId ? (
              // On a phone this pane is the whole screen: the way back is needed while loading or not found too.
              <IconButton
                className="m-2 self-start sm:hidden"
                variant="ghost"
                size="sm"
                aria-label={t("messages.action.back")}
                icon={<ArrowLeft className="size-4" />}
                onClick={() => select("")}
              />
            ) : null}
            <div className="flex flex-1 items-center justify-center p-4">
              {elsewhere ? (
                <EmptyState
                  title={t("messages.view.elsewhere")}
                  description={switchFailed || undefined}
                  action={
                    <Button size="sm" loading={switching} onClick={() => void switchTo(wanted, true)}>
                      {t("messages.action.switch")}
                    </Button>
                  }
                />
              ) : (
                <EmptyState title={t(openId && list ? "messages.view.not_found" : "messages.view.pick")} />
              )}
            </div>
          </>
        )}
      </section>
      <NewConversation
        open={creating}
        home={home}
        onClose={() => setCreating(false)}
        onOpened={(c) => {
          setCreating(false);
          setList((rows) => [c, ...(rows ?? []).filter((r) => r.id !== c.id)]);
          select(c.id);
        }}
      />
    </div>
  );
}
