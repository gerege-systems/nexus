"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One open conversation: its messages, oldest at the top, and the composer.
// What is new arrives by polling after the newest message's cursor every four
// seconds while the tab is visible — slower after an ask that failed, back to
// four once one succeeds (src/shared/hooks/use-poll); scrolling to the top
// loads what came before.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";

import { Alert, Avatar, Button, IconButton, Textarea, cn } from "@gerege-systems/ui";
import { ApiError } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { MESSAGES_READ } from "@/shared/api/messages";
import { formatDay, formatMoment, formatTime } from "@/shared/datetime";
import { startPoll } from "@/shared/hooks/use-poll";
import { useI18n } from "@/shared/i18n";
import { initialsOf } from "@/shell/user-menu";
import { cursorOf, messagesApi, type Conversation, type Message } from "./api";

const POLL_MS = 4000;
const GROUP_MS = 5 * 60 * 1000;
const MAX = 4000;

/** A message on screen: the server's, or one of mine still on its way (pending) or refused (failed). */
type Item = Message & { pending?: boolean; failed?: string };

// created_at is RFC3339 with the fraction's trailing zeros trimmed, so pad it to
// compare as text at the server's precision (Date keeps only milliseconds).
const stampKey = (at: string) => {
  const [whole, fraction = ""] = at.replace(/Z$/, "").split(".");
  return `${whole}.${fraction.padEnd(9, "0")}`;
};
// What is still mine alone (pending, failed) stays at the bottom: its time is this device's clock.
const local = (m: Item) => (m.pending || m.failed ? 1 : 0);
const byOrder = (a: Item, b: Item) =>
  local(a) - local(b) || stampKey(a.created_at).localeCompare(stampKey(b.created_at)) || a.id.localeCompare(b.id);

/** Adds what is not on screen yet, by id (a poll and a send can both bring the same message back), in the server's order. */
function merge(items: Item[], incoming: Message[]): Item[] {
  const seen = new Set(items.map((m) => m.id));
  return [...items, ...incoming.filter((m) => !seen.has(m.id))].sort(byOrder);
}

// Same sender within five minutes reads as one burst.
const together = (a: Item | undefined, b: Item | undefined) =>
  !!a && !!b && a.sender_id === b.sender_id && Math.abs(Date.parse(b.created_at) - Date.parse(a.created_at)) <= GROUP_MS;

interface Props {
  conversation: Conversation;
  title: string;
  me: string;
  home: boolean;
  mayBlock: boolean;
  onBack: () => void;
  /** What changed in this conversation's list row: read, sent to, or blocked. */
  onChange: (change: Partial<Conversation>) => void;
  onLeft: () => void;
}

export function Thread({ conversation, title, me, home, mayBlock, onBack, onChange, onLeft }: Props) {
  const { t } = useI18n();
  const id = conversation.id;
  const [items, setItems] = useState<Item[]>([]);
  const [older, setOlder] = useState<string | undefined>();
  const [failure, setFailure] = useState("");
  const [blocked, setBlocked] = useState(conversation.blocked);
  const [closed, setClosed] = useState(!!conversation.closed);
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  // Where polling resumes: only the server's pages move it. A message I sent
  // must not, or whatever others wrote since the last poll would be skipped.
  const cursor = useRef<string | undefined>(undefined);
  const changed = useRef(onChange);
  useEffect(() => {
    changed.current = onChange;
  });
  // Set before older messages are prepended, so the view stays where it was.
  const heightBefore = useRef<number | null>(null);
  const loadingOlder = useRef(false);

  useEffect(() => {
    let alive = true;
    const markRead = () =>
      messagesApi.read(id).then(
        () => {
          changed.current({ unread: 0 });
          // The header badge asks again rather than waiting for its next tick.
          window.dispatchEvent(new Event(MESSAGES_READ));
        },
        () => undefined,
      );
    messagesApi.messages(id, {}).then(
      (page) => {
        if (!alive) return;
        const first = page.messages ?? [];
        const newest = first.at(-1);
        if (newest) cursor.current = cursorOf(newest);
        setItems((now) => merge(now, first));
        setOlder(page.next);
        void markRead();
      },
      (error) => alive && setFailure(describeError(error, t)),
    );
    // A refusal is thrown to the poll, which waits longer before it asks again.
    const stop = startPoll(async () => {
      const page = await messagesApi.messages(id, cursor.current ? { after: cursor.current } : {});
      const fresh = page.messages ?? [];
      const newest = fresh.at(-1);
      if (!alive || !newest) return;
      cursor.current = page.next ?? cursorOf(newest);
      setItems((now) => merge(now, fresh));
      if (fresh.some((m) => m.sender_id !== me)) void markRead();
    }, POLL_MS);
    return () => {
      alive = false;
      stop();
    };
  }, [id, me, t]);

  // Keep the newest in view, unless older ones were just put above.
  const lastId = items.at(-1)?.id;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (heightBefore.current !== null) {
      el.scrollTop = el.scrollHeight - heightBefore.current;
      heightBefore.current = null;
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, [lastId, items.length]);

  const loadOlder = () => {
    const el = scroller.current;
    if (!el || !older || loadingOlder.current || el.scrollTop > 40) return;
    loadingOlder.current = true;
    messagesApi
      .messages(id, { before: older })
      .then((page) => {
        heightBefore.current = el.scrollHeight;
        setItems((now) => merge(now, page.messages ?? []));
        setOlder(page.next);
      })
      .catch(() => undefined)
      .finally(() => (loadingOlder.current = false));
  };

  const deliver = (temp: string, body: string) => {
    messagesApi.send(id, body).then(
      (sent) => {
        setItems((now) =>
          merge(
            now.filter((m) => m.id !== temp),
            [sent],
          ),
        );
        onChange({ last_message: sent, last_message_at: sent.created_at });
      },
      (error) => {
        if (error instanceof ApiError && error.status === 403 && conversation.kind === "partner") setClosed(true);
        else if (error instanceof ApiError && error.status === 403 && home) setBlocked(true);
        const why = error instanceof ApiError && error.status === 429 ? t("messages.message.rate") : t("messages.message.not_sent");
        setItems((now) => now.map((m) => (m.id === temp ? { ...m, pending: false, failed: why } : m)));
      },
    );
  };

  const send = () => {
    const body = draft.trim();
    if (!body) return;
    const temp = crypto.randomUUID();
    setItems((now) => [
      ...now,
      { id: temp, sender_id: me, sender_name: "", as_tenant: false, body, created_at: new Date().toISOString(), pending: true },
    ]);
    setDraft("");
    deliver(temp, body);
  };

  const retry = (m: Item) => {
    setItems((now) => now.map((n) => (n.id === m.id ? { ...n, pending: true, failed: undefined } : n)));
    deliver(m.id, m.body);
  };

  const toggleBlock = () =>
    messagesApi.block(id, !blocked).then(
      () => {
        setBlocked(!blocked);
        onChange({ blocked: !blocked });
      },
      (error) => setFailure(describeError(error, t)),
    );

  const leave = () => messagesApi.leave(id).then(onLeft, (error) => setFailure(describeError(error, t)));

  // A line between days, as the design reads a long thread.
  const dayOf = (at: string) => new Date(at).toDateString();
  const sub =
    conversation.kind === "staff"
      ? (conversation.members ?? []).map((m) => m.name).join(", ")
      : conversation.kind === "partner"
        ? `${t("messages.view.partner")} · ${t(conversation.party_kind === "personal" ? "partners.kind.personal" : "partners.kind.organisation")}`
        : home
          ? t("messages.view.organisation")
          : conversation.tenant_name;

  return (
    <>
      <header className="flex h-[72px] flex-none items-center gap-3 border-b border-line px-5">
        <IconButton
          className="md:hidden"
          variant="ghost"
          size="sm"
          aria-label={t("messages.action.back")}
          icon={<ArrowLeft className="size-4" />}
          onClick={onBack}
        />
        <Avatar size="md" fallback={initialsOf(title)} />
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate text-base font-semibold text-foreground">{title}</h2>
          {sub ? <p className="m-0 truncate text-xs text-subtle">{sub}</p> : null}
        </div>
        {mayBlock ? (
          <Button size="sm" variant="outline" onClick={() => void toggleBlock()}>
            {t(blocked ? "messages.action.unblock" : "messages.action.block")}
          </Button>
        ) : null}
        {conversation.kind === "staff" ? (
          <Button size="sm" variant="outline" onClick={() => void leave()}>
            {t("messages.action.leave")}
          </Button>
        ) : null}
      </header>
      {failure ? (
        <Alert variant="danger" className="m-4">
          {failure}
        </Alert>
      ) : null}
      <div
        ref={scroller}
        onScroll={loadOlder}
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-background-subtle px-6 py-6"
      >
        {items.map((m, i) => {
          const mine = m.sender_id === me;
          const first = !together(items[i - 1], m);
          const last = !together(m, items[i + 1]);
          const newDay = !items[i - 1] || dayOf(items[i - 1].created_at) !== dayOf(m.created_at);
          return (
            <div key={m.id} className="flex flex-col">
              {newDay ? (
                <div className="my-3 flex items-center gap-3 text-xs font-medium text-subtle">
                  <span className="h-px flex-1 bg-line" />
                  {formatDay(m.created_at)}
                  <span className="h-px flex-1 bg-line" />
                </div>
              ) : null}
              <div className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start", first && !newDay && "mt-4")}>
                {first && !mine && m.sender_name ? (
                  <span className="px-1 text-xs text-subtle">
                    <b className="font-semibold text-muted">{m.sender_name}</b>
                    {(home || conversation.kind === "partner") && m.staff_name ? (
                      <>
                        {" · "}
                        <span>{m.staff_name}</span>
                      </>
                    ) : null}
                  </span>
                ) : null}
                <div
                  title={formatMoment(m.created_at)}
                  className={cn(
                    "max-w-[70%] px-3.5 py-2.5 text-sm leading-normal break-words whitespace-pre-wrap",
                    mine
                      ? "rounded-[16px_16px_4px_16px] bg-accent text-on-accent"
                      : "rounded-[16px_16px_16px_4px] border border-line bg-surface text-foreground",
                    m.pending && "opacity-60",
                  )}
                >
                  {m.body}
                </div>
                {last ? <span className="px-1 text-xs text-subtle">{formatTime(m.created_at)}</span> : null}
                {m.failed ? (
                  <span className="flex items-center gap-1 px-1 text-xs text-danger">
                    {m.failed}
                    <button type="button" className="font-semibold underline" onClick={() => retry(m)}>
                      {t("messages.action.retry")}
                    </button>
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
      {closed ? (
        <p className="m-0 border-t border-line px-5 py-4 text-sm text-muted">{t("messages.message.partner_ended")}</p>
      ) : home && blocked ? (
        <p className="m-0 border-t border-line px-5 py-4 text-sm text-muted">{t("messages.message.blocked")}</p>
      ) : (
        <form
          className="flex flex-none items-end gap-2.5 border-t border-line px-5 pt-3.5 pb-[18px]"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <Textarea
            className="flex-1"
            label={t("messages.field.compose")}
            hideLabel
            placeholder={t("messages.field.compose")}
            autoResize
            minRows={1}
            maxRows={6}
            maxLength={MAX}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
          />
          <Button type="submit" size="lg" className="rounded-xl" disabled={!draft.trim()} trailingIcon={<Send className="size-4" />}>
            {t("messages.action.send")}
          </Button>
        </form>
      )}
    </>
  );
}
