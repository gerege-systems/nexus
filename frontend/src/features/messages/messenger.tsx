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
import { MessageCircle, Plus } from "lucide-react";

import { Alert, Avatar, Button, Skeleton, cn } from "@gerege-systems/ui";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { MessagesEmpty, MessagesShell, rowClass, shortWhen } from "@/shared/messages-shell";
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
  if (c.kind === "partner") return c.party_name || c.title;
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
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  const shown = list?.filter((c) => !needle || titleOf(c, home, me?.id).toLowerCase().includes(needle));

  return (
    <>
      <MessagesShell
        home={home}
        label={t("messages.view.title")}
        search={query}
        onSearch={setQuery}
        showDetail={!!openId}
        action={
          <button
            type="button"
            onClick={() => setCreating(true)}
            aria-label={t("messages.action.new")}
            title={t("messages.action.new")}
            className="grid size-11 flex-none place-items-center rounded-[10px] bg-accent text-on-accent hover:opacity-90"
          >
            <Plus className="size-[18px]" aria-hidden />
          </button>
        }
        list={
          <>
            {failure ? (
              <Alert variant="danger" className="m-2">
                {failure}
              </Alert>
            ) : null}
            {list === null && !failure ? [0, 1, 2].map((i) => <Skeleton key={i} className="m-2 h-12" />) : null}
            {shown?.length === 0 ? <p className="m-0 px-4 py-10 text-center text-sm text-subtle">{t("messages.view.empty")}</p> : null}
            {shown?.map((c) => {
              const name = titleOf(c, home, me?.id);
              const unread = c.id !== openId ? c.unread : 0;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => select(c.id)}
                  aria-current={c.id === openId || undefined}
                  className={rowClass(c.id === openId)}
                >
                  <Avatar size="lg" fallback={initialsOf(name)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline justify-between gap-2">
                      <b className={cn("truncate text-[15px]", unread ? "font-bold" : "font-semibold")}>{name}</b>
                      <span className="flex-none text-xs text-subtle">{shortWhen(c.last_message?.created_at ?? c.last_message_at)}</span>
                    </span>
                    <span className="flex items-center justify-between gap-2">
                      <span className={cn("truncate text-[13px]", unread ? "font-semibold text-foreground" : "text-subtle")}>
                        {c.last_message
                          ? `${c.last_message.sender_name ? `${c.last_message.sender_name}: ` : ""}${c.last_message.body}`
                          : ""}
                      </span>
                      {unread ? (
                        <span
                          aria-label={t("messages.state.unread")}
                          className="grid h-5 min-w-5 flex-none place-items-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-on-accent"
                        >
                          {unread}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </button>
              );
            })}
          </>
        }
        detail={
          current && me ? (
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
          ) : elsewhere ? (
            <MessagesEmpty
              icon={<MessageCircle />}
              title={t("messages.view.elsewhere")}
              text={switchFailed || undefined}
              action={
                <Button size="sm" loading={switching} onClick={() => void switchTo(wanted, true)}>
                  {t("messages.action.switch")}
                </Button>
              }
            />
          ) : (
            <MessagesEmpty
              icon={<MessageCircle />}
              title={t(openId && list ? "messages.view.not_found" : "messages.view.pick")}
              // On a phone this column is the whole screen: the way back is needed when nothing opened too.
              action={
                openId ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="md:hidden"
                    aria-label={t("messages.action.back")}
                    onClick={() => select("")}
                  >
                    ← {t("messages.action.back")}
                  </Button>
                ) : undefined
              }
            />
          )
        }
      />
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
    </>
  );
}
