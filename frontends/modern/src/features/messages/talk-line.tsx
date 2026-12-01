"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The line at the foot of the board and the conversation that grows out of it (esign's TalkLine, docs/FRONTEND_MODERN.md:
// the chat and the assistant in one field). Closed, the line alone: ✦, the field, the latest faces and «Яриа». Asked, or
// ✦ / «Яриа» pressed, it grows upward into one card: down its side the assistant, then the conversations — each face
// with what is unread; beside them the one open: the assistant's thread, or a conversation as the messenger draws it
// (./thread, its own composer the field while it is open). Esc or «Хураах» folds it back, the threads kept.

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BotMessageSquare, ChevronDown, Send, Sparkles, SquarePen } from "lucide-react";
import { cn } from "@/lib/utils";
import { aiApi } from "@/features/ai/api";
import { describeError } from "@/shared/api/error";
import { useI18n } from "@/shared/i18n";
import { Face } from "@/shared/messages-shell";
import { onLive } from "@/shared/live";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import { messagesApi, type Conversation } from "./api";
import { titleOf } from "./messenger";
import { Thread } from "./thread";

type Said = { role: "user" | "model"; text: string };

const round =
  "grid shrink-0 place-items-center rounded-full outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-[18px]";

export function TalkLine() {
  const { t, locale } = useI18n();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const pathname = usePathname() ?? "";
  const [chats, setChats] = useState<Conversation[]>([]);
  const load = useCallback(
    () =>
      messagesApi.conversations().then(
        (list) => setChats(list.filter((c) => !c.closed)),
        () => undefined,
      ),
    [],
  );
  useEffect(() => {
    void load();
    return onLive(["messages"], () => void load());
  }, [load]);

  const [open, setOpen] = useState(false);
  const [talk, setTalk] = useState("ai");
  const [said, setSaid] = useState<Said[]>([]);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const conv = chats.find((c) => c.id === talk);
  const name = (c: Conversation) => titleOf(c, home, me?.id);
  const unread = chats.filter((c) => c.unread > 0).length;

  // In braces: a newer browser's scrollIntoView returns a promise, which an effect may not.
  useEffect(() => {
    void end.current?.scrollIntoView({ block: "end" });
  }, [said, busy]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const ask = async (q: string) => {
    setTalk("ai");
    setOpen(true);
    const history = said;
    setSaid([...history, { role: "user", text: q }]);
    setBusy(true);
    try {
      const r = await aiApi.chatAI({ prompt: q, lang: locale, history });
      setSaid((all) => [...all, { role: "model", text: r.answer || r.reply }]);
    } catch (error) {
      setSaid((all) => [...all, { role: "model", text: describeError(error, t) }]);
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const q = text.trim();
    if (!q || busy) return;
    setText("");
    void ask(q);
  };
  const openChats = () => {
    setTalk(chats.find((c) => c.unread > 0)?.id ?? chats[0]?.id ?? "ai");
    setOpen(true);
  };

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-3 z-30 flex flex-col items-stretch gap-2",
        "bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-5 lg:right-[380px] lg:left-[350px]",
      )}
    >
      {open ? (
        <section
          aria-label={t("messages.view.title")}
          className="pointer-events-auto mx-auto grid h-[min(64dvh,600px)] w-full max-w-[760px] grid-cols-[64px_minmax(0,1fr)] overflow-hidden rounded-[var(--r-panel)] border border-line bg-surface shadow-[0_30px_60px_-24px_rgba(15,20,48,0.45)]"
        >
          {/* The side: the assistant, then each conversation's face with what is unread. */}
          <nav aria-label={t("messages.view.title")} className="flex flex-col items-center gap-2 overflow-y-auto border-e border-line py-3">
            <button
              type="button"
              aria-current={talk === "ai" || undefined}
              aria-label={t("ai.view.title")}
              title={t("ai.view.title")}
              onClick={() => setTalk("ai")}
              className={cn(round, "size-11 bg-primary text-primary-foreground", talk === "ai" && "ring-2 ring-foreground ring-offset-2")}
            >
              <Sparkles aria-hidden />
            </button>
            {/* What the AI assistants sent (the messenger's «AI-аас ирсэн»): its own place, a press away. */}
            <Link
              href={home ? "/account/messages/received" : `${/^\/org\/[^/]+/.exec(pathname)?.[0] ?? "/org"}/messages/received`}
              aria-label={t("home.received.title")}
              title={t("home.received.title")}
              className={cn(round, "size-11 border border-line bg-surface text-foreground hover:bg-muted")}
            >
              <BotMessageSquare aria-hidden />
            </Link>
            {chats.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-current={c.id === talk || undefined}
                title={name(c)}
                onClick={() => setTalk(c.id)}
                className={cn("relative rounded-full outline-none", c.id === talk && "ring-2 ring-foreground ring-offset-2")}
              >
                <Face name={name(c)} size={44} />
                {c.unread > 0 ? (
                  <em className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full bg-[var(--c-yellow)] px-1 text-[length:var(--t-12)] font-extrabold text-[var(--c-ink)] not-italic">
                    {c.unread}
                  </em>
                ) : null}
              </button>
            ))}
            <button
              type="button"
              aria-label={t("talk.fold")}
              title={t("talk.fold")}
              onClick={() => setOpen(false)}
              className={cn(round, "mt-auto size-10 border border-line bg-surface hover:bg-muted")}
            >
              <ChevronDown aria-hidden />
            </button>
          </nav>
          <div className="relative flex min-h-0 min-w-0 flex-col">
            {conv ? (
              <Thread
                key={conv.id}
                conversation={conv}
                title={name(conv)}
                me={me?.id ?? ""}
                home={home}
                mayBlock={false}
                onBack={() => setTalk("ai")}
                onChange={() => void load()}
                onLeft={() => {
                  void load();
                  setTalk("ai");
                }}
              />
            ) : (
              <>
                <header className="flex items-center gap-2 border-b border-line px-4 py-3">
                  <span className="flex min-w-0 flex-1 flex-col leading-tight">
                    <b className="text-[length:var(--t-14)] font-extrabold text-foreground">{t("ai.view.title")}</b>
                    <small className="text-[length:var(--t-12)] text-muted-foreground">{t("talk.ai_sub")}</small>
                  </span>
                  {said.length ? (
                    <button
                      type="button"
                      aria-label={t("talk.new")}
                      title={t("talk.new")}
                      onClick={() => setSaid([])}
                      className={cn(round, "size-9 hover:bg-muted")}
                    >
                      <SquarePen aria-hidden />
                    </button>
                  ) : null}
                </header>
                <div aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
                  {said.length === 0 ? <p className="m-0 text-[length:var(--t-14)] text-muted-foreground">{t("talk.ai_hello")}</p> : null}
                  {said.map((m, i) => (
                    <p
                      key={i}
                      className={cn(
                        "m-0 max-w-[85%] rounded-[var(--r-card)] px-3.5 py-2 text-[length:var(--t-14)] whitespace-pre-wrap",
                        m.role === "user" ? "self-end bg-primary text-primary-foreground" : "self-start bg-muted text-foreground",
                      )}
                    >
                      {m.text}
                    </p>
                  ))}
                  {busy ? <p className="m-0 self-start rounded-[var(--r-card)] bg-muted px-3.5 py-2 text-muted-foreground">•••</p> : null}
                  <div ref={end} />
                </div>
              </>
            )}
          </div>
        </section>
      ) : null}
      {/* The line: the only field — while a conversation is open, its own composer is. */}
      {open && conv ? null : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
          className="pointer-events-auto mx-auto flex h-[60px] w-full max-w-[760px] items-center gap-2 rounded-full border border-line bg-surface p-2 shadow-[0_18px_40px_-20px_rgba(15,20,48,0.4)]"
        >
          <button
            type="button"
            aria-label={t("ai.view.title")}
            title={t("ai.view.title")}
            onClick={() => {
              setTalk("ai");
              setOpen(true);
            }}
            className={cn(round, "size-11 bg-primary text-primary-foreground")}
          >
            <Sparkles aria-hidden />
          </button>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={t("talk.placeholder")}
            placeholder={t(open ? "talk.ask" : "talk.placeholder")}
            className="h-11 min-w-0 flex-1 bg-transparent text-[length:var(--t-14)] text-foreground outline-none placeholder:text-muted-foreground"
          />
          {text.trim() ? (
            <button
              type="submit"
              disabled={busy}
              aria-label={t("messages.action.send")}
              className={cn(round, "size-11 bg-primary text-primary-foreground")}
            >
              <Send aria-hidden />
            </button>
          ) : chats.length ? (
            <button
              type="button"
              onClick={openChats}
              className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-muted ps-1.5 pe-3.5 text-[length:var(--t-14)] font-bold text-foreground outline-none hover:bg-muted/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span aria-hidden className="flex -space-x-2 max-sm:hidden">
                {chats.slice(0, 3).map((c) => (
                  <Face key={c.id} name={name(c)} size={32} className="ring-2 ring-muted" />
                ))}
              </span>
              {t("talk.chats")}
              {unread ? (
                <em className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--c-yellow)] px-1 text-[length:var(--t-12)] font-extrabold text-[var(--c-ink)] not-italic">
                  {unread}
                </em>
              ) : null}
            </button>
          ) : null}
        </form>
      )}
    </div>
  );
}
