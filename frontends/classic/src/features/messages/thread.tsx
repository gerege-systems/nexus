"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// One open conversation: its messages, oldest at the top, and the composer.
// What is new is asked for after the newest message's cursor when the live
// stream says «messages» (shared/live); scrolling to the top loads what came before.

import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, Info, SendHorizontal } from "lucide-react";

import { Alert, Button, IconButton, Popover, PopoverContent, PopoverTrigger, cn } from "@gerege-systems/ui";
import { ApiError } from "@/shared/api/request";
import { describeError } from "@/shared/api/error";
import { MESSAGES_READ } from "@/shared/api/messages";
import { useWide } from "@/shared/board-side";
import { formatDay, formatMoment, formatTime } from "@/shared/datetime";
import { onLive } from "@/shared/live";
import { useShareCards } from "@/features/profile-detail/share-card";
import { useI18n } from "@/shared/i18n";
import { Face, PartnerAction, PartnerInfo, ThreadCards, ThreadSlots, type ThreadCard } from "@/shared/messages-shell";
import { cursorOf, messagesApi, partyOf, type Attachment, type Conversation, type Message } from "./api";
import { AttachButton, Attachments } from "./attachments";

const GROUP_MS = 5 * 60 * 1000;
// A quiet hour, or a new day, puts the time in the middle of the thread, as a messenger does.
const GAP_MS = 60 * 60 * 1000;
const noCards = (): ThreadCard[] => [];
const noSlots = (): { top?: ReactNode; actions?: ReactNode } => ({});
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
  /** More in the «i» panel: a partner's tools (features/partners PartnerTools). */
  aside?: ReactNode;
  /** «Мэдээлэл хүсэх», the right panel's action on a partner: asking them for details (features/partners AskDetails). */
  ask?: ReactNode;
}

export function Thread({ conversation, title, me, home, mayBlock, onBack, onChange, onLeft, aside, ask }: Props) {
  const { t } = useI18n();
  const id = conversation.id;
  const [items, setItems] = useState<Item[]>([]);
  const [older, setOlder] = useState<string | undefined>();
  const [seenAt, setSeenAt] = useState("");
  const [failure, setFailure] = useState("");
  const [blocked, setBlocked] = useState(conversation.blocked);
  const [closed, setClosed] = useState(!!conversation.closed);
  const [draft, setDraft] = useState("");
  const partnerAction = useContext(PartnerAction);
  const partnerInfo = useContext(PartnerInfo);
  // A partner the distribution has a card for: on a computer (md and up, as usePhone) that card stands open
  // beside the thread; asked once, as the thread opens, so a phone never starts on it.
  // The «i» panel opens only when the reader asks for it.
  const [info, setInfo] = useState(false);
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
        setSeenAt(page.seen_at ?? "");
        void markRead();
      },
      (error) => alive && setFailure(describeError(error, t)),
    );
    const fetchNew = async () => {
      const page = await messagesApi.messages(id, cursor.current ? { after: cursor.current } : {});
      if (alive) setSeenAt(page.seen_at ?? "");
      const fresh = page.messages ?? [];
      const newest = fresh.at(-1);
      if (!alive || !newest) return;
      cursor.current = page.next ?? cursorOf(newest);
      setItems((now) => merge(now, fresh));
      if (fresh.some((m) => m.sender_id !== me)) void markRead();
    };
    // A new message comes the moment it is sent (shared/live).
    const stop = onLive(["messages"], () => void fetchNew().catch(() => undefined));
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

  const deliver = (temp: string, body: string, attachments?: Attachment[]) => {
    messagesApi.send(id, body, attachments).then(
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

  const send = (attachments?: Attachment[]) => {
    const body = draft.trim();
    if (!body && !attachments?.length) return;
    const temp = crypto.randomUUID();
    const at = new Date().toISOString();
    setItems((now) => [
      ...now,
      { id: temp, sender_id: me, sender_name: "", as_tenant: false, body, attachments, created_at: at, pending: true },
    ]);
    setDraft("");
    deliver(temp, body, attachments);
  };

  const retry = (m: Item) => {
    setItems((now) => now.map((n) => (n.id === m.id ? { ...n, pending: true, failed: undefined } : n)));
    deliver(m.id, m.body, m.attachments);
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
  // «Чат устгах», asked once in the panel itself (no browser confirm).
  const [clearing, setClearing] = useState(false);
  const clear = () => messagesApi.clear(id).then(onLeft, (error) => setFailure(describeError(error, t)));

  // Nothing written under the floating buttons (top right), however few the messages.
  const party = partyOf(conversation, home);
  const floats = !!party && !!partnerAction;
  // The «i» panel only when it holds more than the name the head already shows.
  // Always: «Чат устгах» is there for every conversation.
  const hasInfo = true;
  const dayOf = (at: string) => new Date(at).toDateString();
  // An app's cards with this partner (ThreadCards), each at its moment among the messages.
  const partyConv = {
    ...conversation,
    kind: partyOf(conversation, home) ? "partner" : conversation.kind,
    party_id: partyOf(conversation, home),
  };
  // The core's own among them: the requests for details either way (features/profile-detail/share-card).
  const cards = [...(useContext(ThreadCards) ?? noCards)(partyConv), ...useShareCards(partyConv.party_id)].sort(
    (a, b) => Date.parse(a.at) - Date.parse(b.at),
  );
  // The app's parts: what is open with this partner (under the head), what is the reader's turn (over the composer).
  const slots = (useContext(ThreadSlots) ?? noSlots)(partyConv);
  // By the moment, not the text: the apps' times and the messages' are not written alike.
  const cardsIn = (from: string | undefined, to: string | undefined) =>
    cards.filter((c) => (!from || Date.parse(c.at) > Date.parse(from)) && (!to || Date.parse(c.at) <= Date.parse(to)));
  const drawCards = (list: ThreadCard[]) =>
    list.map((c) => (
      <div key={`card:${c.key}`} className="my-3 flex flex-col">
        {c.node}
      </div>
    ));
  const sub =
    conversation.kind === "staff"
      ? (conversation.members ?? []).map((m) => m.name).join(", ")
      : conversation.kind === "partner"
        ? `${t("messages.view.partner")} · ${t(conversation.party_kind === "personal" ? "partners.kind.personal" : "partners.kind.organisation")}`
        : home
          ? t("messages.view.organisation")
          : conversation.tenant_name;
  // A bubble's corners: round, but flat where it touches its neighbour of the same burst.
  const corners = (mine: boolean, first: boolean, last: boolean) => {
    const side = mine ? ["rounded-tr-[4px]", "rounded-br-[4px]"] : ["rounded-tl-[4px]", "rounded-bl-[4px]"];
    return cn("rounded-[18px]", !first && side[0], !last && side[1]);
  };

  // What there is to know and do about them: under the «i» on a narrow screen, the right panel on a computer.
  const wide = useWide();
  const infoBody = (
    <>
      {/* Who it is, on one compact line: the face, the name and what they are. */}
      <div className="flex items-center gap-3">
        <Face name={title} size={40} />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-[15px] text-foreground">{title}</b>
          {sub ? <span className="block truncate text-[13px] text-subtle">{sub}</span> : null}
        </div>
      </div>
      {partnerInfo && party ? (
        <div className="mt-2 w-full">{partnerInfo({ name: title, kind: conversation.party_kind ?? "organisation" })}</div>
      ) : null}
      {/* The panel's action on the partner (asking for details), then what else this side can do (PartnerTools). */}
      {ask && party ? <div className="mt-4 w-full">{ask}</div> : null}
      {aside ? <div className="mt-4 w-full">{aside}</div> : null}
      <div className="mt-4 flex w-full flex-col gap-2">
        {mayBlock ? (
          <Button variant="secondary" onClick={() => void toggleBlock()}>
            {t(blocked ? "messages.action.unblock" : "messages.action.block")}
          </Button>
        ) : null}
        {conversation.kind === "staff" ? (
          <Button variant="secondary" onClick={() => void leave()}>
            {t("messages.action.leave")}
          </Button>
        ) : null}
        {clearing ? (
          <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
            <p className="m-0 text-[13px] text-foreground">{t("messages.clear.confirm")}</p>
            <div className="flex gap-2">
              <Button size="sm" variant="destructive" onClick={() => void clear()}>
                {t("messages.clear.action")}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setClearing(false)}>
                {t("base.action.cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="outline" className="text-danger" onClick={() => setClearing(true)}>
            {t("messages.clear.action")}
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className="flex min-h-0 flex-1">
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", info && "max-md:hidden")}>
        <header className="flex h-[64px] flex-none items-center gap-3 border-b border-line px-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <IconButton
            className="md:hidden"
            variant="ghost"
            size="sm"
            aria-label={t("messages.action.back")}
            icon={<ArrowLeft className="size-4" />}
            onClick={onBack}
          />
          <Face name={title} size={40} />
          <div className="min-w-0 flex-1">
            <h2 className="m-0 truncate text-[15px] font-semibold text-foreground">{title}</h2>
            {sub ? <p className="m-0 truncate text-xs text-subtle">{sub}</p> : null}
          </div>
          {/* What there is to know and do about them, opened under the «i» (as a messenger's menu). */}
          {hasInfo && !wide ? (
            <Popover open={info} onOpenChange={setInfo}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={t("messages.action.info")}
                  aria-pressed={info}
                  title={t("messages.action.info")}
                  className={cn(
                    "grid size-10 flex-none place-items-center rounded-full text-accent outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring",
                    info && "bg-accent-soft",
                  )}
                >
                  {/* As large as the face before the name (40px): the circle fills the button. */}
                  <Info className="size-10" strokeWidth={1.5} aria-hidden />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                className="flex max-h-[70dvh] w-[340px] max-w-[calc(100vw-32px)] flex-col gap-2 overflow-y-auto rounded-[18px] p-4"
              >
                {infoBody}
              </PopoverContent>
            </Popover>
          ) : null}
        </header>
        {slots.top ? <div className="flex-none">{slots.top}</div> : null}
        {failure ? (
          <Alert variant="danger" className="m-4">
            {failure}
          </Alert>
        ) : null}
        <div className="relative flex min-h-0 flex-1 flex-col">
          {/* Floating over the messages, top right: the distribution's action on this partner (PartnerAction); asking
            for details is the right panel's (2026-11-22). The composer is only what is written. */}
          {floats ? (
            <div className="flex flex-none justify-end gap-3 bg-surface px-4 pt-3">
              {partnerAction?.({ name: title, kind: conversation.party_kind ?? "organisation", where: "float" })}
            </div>
          ) : null}
          <div ref={scroller} onScroll={loadOlder} className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface px-4 py-4">
            {items.map((m, i) => {
              const mine = m.sender_id === me;
              const prev = items[i - 1];
              const first = !together(prev, m);
              const last = !together(m, items[i + 1]);
              const newDay = !prev || dayOf(prev.created_at) !== dayOf(m.created_at);
              const gap = newDay || Date.parse(m.created_at) - Date.parse(prev.created_at) > GAP_MS;
              return (
                <div key={m.id} className="flex flex-col">
                  {drawCards(cardsIn(prev?.created_at, m.created_at))}
                  {gap ? (
                    <div className="my-4 text-center text-xs font-medium text-subtle">
                      {newDay ? `${formatDay(m.created_at)} ${formatTime(m.created_at)}` : formatTime(m.created_at)}
                    </div>
                  ) : null}
                  <div className={cn("flex flex-col", mine ? "items-end" : "items-start", first && !gap ? "mt-2" : "mt-0.5")}>
                    {first && !mine && m.sender_name && conversation.kind === "staff" ? (
                      <span className="ms-12 mb-0.5 text-xs text-subtle">{m.sender_name}</span>
                    ) : null}
                    {first && !mine && (home || conversation.kind === "partner") && m.staff_name ? (
                      <span className="ms-12 mb-0.5 text-xs text-subtle">{m.staff_name}</span>
                    ) : null}
                    <div className={cn("flex max-w-[75%] items-end gap-2", mine && "flex-row-reverse")}>
                      {mine ? null : last ? (
                        <Face name={m.sender_name || title} size={40} />
                      ) : (
                        <span aria-hidden className="w-10 flex-none" />
                      )}
                      <div
                        hidden={!m.body}
                        title={formatMoment(m.created_at)}
                        className={cn(
                          "px-3 py-2 text-[15px] leading-snug break-words whitespace-pre-wrap",
                          corners(mine, first, last),
                          mine ? "bg-accent text-on-accent" : "bg-background-muted text-foreground",
                          m.pending && "opacity-60",
                        )}
                      >
                        {m.body}
                      </div>
                    </div>
                    <Attachments m={m} conversation={id} mine={mine} />
                    {/* A burst's time under its last message, as a messenger shows it. */}
                    {last && !m.failed && !m.pending ? (
                      <span className={cn("nx-msg-time mt-0.5 px-1 text-[11px] text-subtle", !mine && "ms-12")}>
                        {formatTime(m.created_at)}
                        {mine && i === items.length - 1 && seenAt && Date.parse(seenAt) >= Date.parse(m.created_at)
                          ? ` · ${t("messages.view.seen")}`
                          : ""}
                      </span>
                    ) : null}
                    {m.failed ? (
                      <span className="mt-1 flex items-center gap-1 px-1 text-xs text-danger">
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
            {drawCards(cardsIn(items.at(-1)?.created_at, undefined))}
          </div>
        </div>
        {closed ? (
          <p className="m-0 border-t border-line px-5 py-4 text-center text-sm text-muted">{t("messages.message.partner_ended")}</p>
        ) : home && blocked ? (
          <p className="m-0 border-t border-line px-5 py-4 text-center text-sm text-muted">{t("messages.message.blocked")}</p>
        ) : (
          <>
            {slots.actions ? <div className="flex-none border-t border-line px-3 pt-2.5">{slots.actions}</div> : null}
            <form
              className="flex flex-none items-end gap-2 px-4 pt-2 pb-3"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <AttachButton conversation={id} onReady={send} />
              <textarea
                aria-label={t("messages.field.compose")}
                placeholder={t("messages.field.compose")}
                rows={1}
                maxLength={MAX}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send();
                  }
                }}
                className="max-h-36 min-h-10 flex-1 resize-none rounded-[20px] border-0 bg-background-muted px-4 py-2.5 text-[15px] leading-5 text-foreground outline-none [field-sizing:content] focus-visible:ring-2 focus-visible:ring-ring"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                aria-label={t("messages.action.send")}
                title={t("messages.action.send")}
                className="grid size-10 flex-none place-items-center rounded-full text-accent outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
              >
                <SendHorizontal className="size-5" aria-hidden />
              </button>
            </form>
          </>
        )}
      </div>
      {/* On a computer the third panel, as every person's screen has: who they are and what can be done. */}
      {hasInfo && wide ? (
        <aside
          aria-label={t("messages.action.info")}
          className="flex w-[340px] flex-none flex-col gap-2 overflow-y-auto border-s border-line p-4"
        >
          {infoBody}
        </aside>
      ) : null}
    </div>
  );
}
