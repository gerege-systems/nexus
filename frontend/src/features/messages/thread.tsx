"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One open conversation: its messages, oldest at the top, and the composer.
// What is new arrives by polling after the newest message's cursor every four
// seconds while the tab is visible; scrolling to the top loads what came before.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Send } from "lucide-react";

import { Alert, Avatar, Button, IconButton, Textarea, cn } from "@gerege-systems/ui";
import { ApiError } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { MESSAGES_READ } from "@/shared/api/messages";
import { formatMoment } from "@/shared/datetime";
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
  const [draft, setDraft] = useState("");
  const scroller = useRef<HTMLDivElement>(null);
  // Where polling resumes: only the server's pages move it. A message I sent
  // must not, or whatever others wrote since the last poll would be skipped.
  const cursor = useRef<string | undefined>(undefined);
  const changed = useRef(onChange);
  changed.current = onChange;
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
    const timer = setInterval(() => {
      if (document.hidden) return;
      messagesApi.messages(id, cursor.current ? { after: cursor.current } : {}).then(
        (page) => {
          const fresh = page.messages ?? [];
          const newest = fresh.at(-1);
          if (!alive || !newest) return;
          cursor.current = page.next ?? cursorOf(newest);
          setItems((now) => merge(now, fresh));
          if (fresh.some((m) => m.sender_id !== me)) void markRead();
        },
        () => undefined, // the next tick asks again
      );
    }, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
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
        if (error instanceof ApiError && error.status === 403 && home) setBlocked(true);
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

  return (
    <>
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <IconButton
          className="sm:hidden"
          variant="ghost"
          size="sm"
          aria-label={t("messages.action.back")}
          icon={<ArrowLeft className="size-4" />}
          onClick={onBack}
        />
        <Avatar size="md" fallback={initialsOf(title)} />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</h2>
        {mayBlock ? (
          <Button size="sm" variant="ghost" onClick={() => void toggleBlock()}>
            {t(blocked ? "messages.action.unblock" : "messages.action.block")}
          </Button>
        ) : null}
        {conversation.kind === "staff" ? (
          <Button size="sm" variant="ghost" onClick={() => void leave()}>
            {t("messages.action.leave")}
          </Button>
        ) : null}
      </header>
      {failure ? (
        <Alert variant="danger" className="m-4">
          {failure}
        </Alert>
      ) : null}
      <div ref={scroller} onScroll={loadOlder} className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-4 py-3">
        {items.map((m, i) => {
          const mine = m.sender_id === me;
          const first = !together(items[i - 1], m);
          const last = !together(m, items[i + 1]);
          return (
            <div key={m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start", first && "mt-2")}>
              <div
                title={formatMoment(m.created_at)}
                className={cn(
                  "max-w-[80%] rounded-2xl px-3 py-2 text-sm break-words whitespace-pre-wrap",
                  mine ? "bg-accent text-on-accent" : "bg-surface text-foreground",
                  m.pending && "opacity-60",
                )}
              >
                {m.body}
              </div>
              {last && !mine && m.sender_name ? <span className="mt-0.5 px-1 text-xs text-subtle">{m.sender_name}</span> : null}
              {last && !mine && home && m.staff_name ? <span className="px-1 text-[11px] text-subtle">{m.staff_name}</span> : null}
              {m.failed ? (
                <span className="mt-0.5 flex items-center gap-1 px-1 text-xs text-danger">
                  {m.failed}
                  <button type="button" className="font-semibold underline" onClick={() => retry(m)}>
                    {t("messages.action.retry")}
                  </button>
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {home && blocked ? (
        <p className="m-0 border-t border-line px-4 py-3 text-sm text-muted">{t("messages.message.blocked")}</p>
      ) : (
        <form
          className="flex items-end gap-2 border-t border-line px-4 py-3"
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
          <IconButton
            type="submit"
            variant="primary"
            aria-label={t("messages.action.send")}
            icon={<Send className="size-4" />}
            disabled={!draft.trim()}
          />
        </form>
      )}
    </>
  );
}
