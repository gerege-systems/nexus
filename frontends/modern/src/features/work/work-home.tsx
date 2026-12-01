"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Check, Eye, FileText, FilePlus2, LayoutGrid, PanelRight, RefreshCw, ShieldCheck, SquarePen } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { api, type PendingCall, type WorkPageItem } from "@/shell/api";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useBrand } from "@/shared/brand-context";
import { describeCode } from "@/shared/api/error";
import { shownEmail } from "@/shared/shown-email";
import { formatDay, weekdayOf } from "@/shared/datetime";
import type { PersonHomeData } from "@/portals/me/home/use-person-home";
import { WorkSplit } from "./work-canvas";
import { WorkComposer, type Audio, type ComposerSkill } from "./work-composer";
import { WorkConfirm } from "./work-confirm";
import { WORK_TASKS_CHANGED } from "./api";

interface Turn {
  role: "user" | "model";
  text: string;
  tools?: string[];
  degraded?: boolean;
  /** A change on a connected service waiting for the person's yes (not kept: it expires in minutes). */
  confirm?: PendingCall;
}

/** Two sets of ideas; «Өөр санаа» turns between them. */
const IDEAS: TranslationKey[][] = [
  ["home.work.idea.inbox", "home.work.idea.report", "home.work.idea.invite", "home.work.idea.brief"],
  ["home.work.idea.access", "home.work.idea.signins", "home.work.idea.roles", "home.work.idea.apps"],
];

const chip =
  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] text-muted outline-none hover:bg-background-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4";

/**
 * «Work» (/work): a dashboard of its own beside the workspace's dashboard —
 * not a board of figures but a place to hand the assistant a task. A
 * greeting and the task box; under it what is waiting for the person and a
 * few ideas. Once a task is handed over the page is that task: what was
 * asked, what the assistant did (the tools it used), its answer, and the box
 * again for the next instruction. «Шинэ ажил» starts over.
 *
 * The assistant is the same one as everywhere (POST /ai/chat); every action
 * it takes is in the audit log. Each turn is kept (/me/tasks, backend
 * person/work.go): the first one starts a task and the address becomes
 * /work/t/<id>, which reopens it — after a reload, on another device, from
 * the sidebar's list.
 */
export function WorkHome({
  home,
  taskId,
  handed,
  project,
}: {
  home: PersonHomeData;
  taskId?: string;
  handed?: string;
  /** The project a new task is filed in. */
  project?: string;
}) {
  const { t, locale } = useI18n();
  const brand = useBrand();
  const router = useRouter();
  const [task, setTask] = useState<string | undefined>(taskId);
  const [missing, setMissing] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [showPlan, setShowPlan] = useState(false);
  const [ideaSet, setIdeaSet] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const [skills, setSkills] = useState<ComposerSkill[]>([]);
  const [origin, setOrigin] = useState<string | undefined>();
  // Answers kept as pages, by their place in the conversation.
  const [kept, setKept] = useState<Record<number, string>>({});
  // The answer open in the panel beside the conversation, by its turn.
  const [canvas, setCanvas] = useState<number | null>(null);
  const [shared, setShared] = useState(false);
  useEffect(() => {
    void api
      .workSkills()
      .then((r) => setSkills((Array.isArray(r?.items) ? r.items : []).filter((item) => item.enabled)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: "smooth", block: "end" });
  }, [turns, busy]);
  // A kept task, opened by its address.
  useEffect(() => {
    if (!taskId) return;
    let live = true;
    api
      .workTask(taskId)
      .then((found) => {
        if (!live) return;
        setOrigin(found.origin);
        setTurns((found.turns || []).map(({ role, text, tools, degraded }) => ({ role, text, tools, degraded })));
      })
      .catch(() => live && setMissing(true));
    return () => {
      live = false;
    };
  }, [taskId]);
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setElapsed((Date.now() - started) / 1000), 100);
    return () => clearInterval(timer);
  }, [busy, started]);

  const profile = home.profile!;
  const name = profile.name || shownEmail(profile.email);
  const unread = (home.notifications || []).filter((item) => !item.read_at);
  const apps = (home.apps || []).filter((app) => app.installed && app.enabled);
  const now = new Date();
  // The last word was an error, not an answer: the badge says so.
  const failed = !busy && !!turns.at(-1)?.degraded;

  const announce = () => window.dispatchEvent(new Event(WORK_TASKS_CHANGED));
  // Keeping the conversation is best effort and never stops an answer — but one that was not kept
  // is gone on the next load, so the person is told rather than left to find out.
  const unkept = () => toast({ title: t("home.work.unkept"), variant: "warning" });

  /** The assistant's answer to `prompt`, after `prior` (or to the person's yes to `confirm`); shown, then kept. */
  async function answer(id: string | undefined, prompt: string, audio: Audio | undefined, prior: Turn[], confirm?: PendingCall) {
    const history = prior
      .filter((turn) => !turn.degraded)
      .slice(-20)
      .map(({ role, text }) => ({ role, text }));
    setBusy(true);
    setStarted(Date.now());
    setElapsed(0);
    let reply: Turn;
    try {
      const r = await api.chatAI({ prompt: audio ? undefined : prompt, audio, lang: locale, history, confirm });
      reply = {
        role: "model",
        text: r.reply || r.answer,
        tools: r.steps?.map((step) => step.tool),
        degraded: r.degraded,
        confirm: r.confirm,
      };
    } catch (error) {
      reply = {
        role: "model",
        // A known reason in the person's words (balance, key, busy); otherwise the server's sentence.
        text: describeCode(error, t) ?? (error instanceof Error && error.message ? error.message : t("ai.message.request_failed")),
        degraded: true,
      };
    }
    setTurns((list) => [...list, reply]);
    setBusy(false);
    if (id)
      void api
        .keepWorkTurn(id, { role: "model", text: reply.text, tools: reply.tools || [], degraded: !!reply.degraded })
        .then(announce)
        .catch(unkept);
  }

  async function ask(words: string, audio?: Audio, skill?: ComposerSkill) {
    if ((!words && !audio) || busy) return;
    const shown = (skill ? `/${skill.name} ` : "") + (words || t("ai.message.voice_message"));
    // What the assistant reads: the skill's instructions, then the words.
    const text = skill && words ? `${skill.instructions}\n\n${words}` : words;
    const prior = turns;
    setTurns((list) => [...list, { role: "user", text: shown }]);
    // Kept before it is answered, so a task is never lost to a reload. Not
    // being able to keep it does not stop the answer.
    let id = task;
    try {
      if (!id) {
        id = (await api.startWorkTask(shown, project)).id;
        setTask(id);
        window.history.replaceState(null, "", `/work/t/${id}`);
      } else await api.keepWorkTurn(id, { role: "user", text: shown, tools: [], degraded: false });
      announce();
    } catch {
      // The conversation goes on unkept.
      unkept();
    }
    await answer(id, text, audio, prior);
  }

  // A task opened with its question unanswered (a reload mid-answer): ask again.
  const pending = !busy && turns.length > 0 && turns.at(-1)!.role === "user";
  const retry = () => void answer(task, turns.at(-1)!.text, undefined, turns.slice(0, -1));
  /** The person's answer to a change the assistant asked about: yes runs that one call; no changes nothing. */
  async function settle(index: number, yes: boolean) {
    const call = turns[index]?.confirm;
    if (!call || busy) return;
    setTurns((list) => list.map((turn, at) => (at === index ? { ...turn, confirm: undefined } : turn)));
    if (yes) await answer(task, "", undefined, [], call);
    else setTurns((list) => [...list, { role: "model", text: t("work.confirm.cancelled") }]);
  }
  // A scheduled task arrives with its prompt alone: the first answer starts here.
  const asked = useRef(false);
  useEffect(() => {
    if (origin !== "schedule" || !pending || asked.current) return;
    asked.current = true;
    void answer(task, turns.at(-1)!.text, undefined, turns.slice(0, -1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin, pending]);

  /** One answer, kept as a page of its own (/work/pages). */
  async function keepPage(index: number): Promise<WorkPageItem | undefined> {
    const turn = turns[index];
    const question = turns
      .slice(0, index)
      .reverse()
      .find((item) => item.role === "user");
    const title = (question?.text || turn.text).split("\n")[0].slice(0, 80);
    try {
      const page = await api.keepWorkPage({ title, body: turn.text, task_id: task });
      setKept((all) => ({ ...all, [index]: page.id }));
      return page;
    } catch {
      /* the answer stays where it is */
    }
  }

  /** «Хуваалцах» in the panel: kept as a page if it is not yet, opened to its link, the link copied. */
  async function shareAnswer(index: number) {
    try {
      const page = kept[index] ? await api.workPage(kept[index]) : await keepPage(index);
      if (!page) return;
      const open = page.visibility === "link" ? page : await api.updateWorkPage(page.id, { visibility: "link" });
      await navigator.clipboard.writeText(`${window.location.origin}/p/${open.share_token}`);
      setShared(true);
    } catch {
      /* nothing copied: the button says nothing changed */
    }
  }

  const voiceDenied = () => setTurns((list) => [...list, { role: "model", text: t("ai.message.microphone_denied"), degraded: true }]);

  const footer = (
    <>
      <Link href="/apps" className={chip}>
        <LayoutGrid aria-hidden />
        {t("home.work.apps", { n: apps.length })}
      </Link>
      <span className="hidden items-center gap-1.5 px-1 text-[13px] text-subtle sm:inline-flex">
        <ShieldCheck aria-hidden className="size-4" />
        {t("home.work.audited")}
      </span>
    </>
  );

  // A kept task on its way: nothing yet, rather than the landing for a moment.
  if (!turns.length && taskId && !missing) return null;
  if (!turns.length && !taskId)
    return (
      <div className="flex w-full flex-col gap-5 pt-10 sm:pt-16">
        <header className="flex flex-col gap-3.5">
          <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 rounded-[12px]" />
          <h1 className="m-0 text-[28px] leading-[1.3] font-semibold tracking-[-0.015em] text-balance text-foreground">
            {t("home.view.greeting", { name })}
            <br />
            {t("home.work.ask")}
          </h1>
          <p className="m-0 text-sm text-subtle">
            {weekdayOf(now, locale)}, {formatDay(now)}
          </p>
        </header>

        <WorkComposer
          busy={busy}
          onSend={ask}
          onVoiceDenied={voiceDenied}
          placeholder={t("home.work.placeholder")}
          initial={handed}
          footer={footer}
          skills={skills}
          autoFocus
        />

        {unread.length > 0 && (
          <Link
            href={unread[0].link || "/account/messages?f=requests"}
            className="flex items-center gap-3 rounded-[14px] border border-warning-border bg-warning-soft px-3.5 py-3 text-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-surface text-warning [&_svg]:size-4">
              <Bell />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate text-sm font-semibold">{t("home.work.waiting", { n: unread.length })}</span>
              <span className="truncate text-[13px] text-subtle">{unread[0].title}</span>
            </span>
            <span className="text-[13px] font-semibold text-accent">{t("home.work.open")}</span>
          </Link>
        )}

        {/* The ideas fill the work area's width, a card each. */}
        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 xl:grid-cols-4" aria-label={t("home.work.ideas")}>
          {IDEAS[ideaSet].map((key) => (
            <li key={key}>
              <button
                type="button"
                onClick={() => void ask(t(key))}
                className="flex h-full min-h-24 w-full flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-start text-sm text-foreground outline-none hover:border-accent/30 hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span aria-hidden className="grid size-8 place-items-center rounded-[10px] bg-accent-soft text-accent [&_svg]:size-4">
                  <FileText />
                </span>
                {t(key)}
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => setIdeaSet((n) => (n + 1) % IDEAS.length)} className={cn(chip, "self-center")}>
          <RefreshCw aria-hidden />
          {t("home.work.more_ideas")}
        </button>
      </div>
    );

  if (missing)
    return (
      <div className="mx-auto flex w-full max-w-[760px] flex-col items-start gap-3 pt-16">
        <h1 className="m-0 text-lg font-semibold text-foreground">{t("home.work.missing")}</h1>
        <Link href="/work" className={cn(chip, "border border-line")}>
          <SquarePen aria-hidden />
          {t("home.work.new")}
        </Link>
      </div>
    );

  const opened = canvas !== null && turns[canvas] ? turns[canvas] : null;
  return (
    <WorkSplit
      doc={opened && { title: (turns[canvas! - 1]?.text || opened.text).split("\n")[0].slice(0, 80), body: opened.text }}
      onClose={() => setCanvas(null)}
      onShare={() => void shareAnswer(canvas!)}
      shared={shared}
    >
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4 pt-4">
        <div className="flex items-center gap-2">
          <h1 className="m-0 min-w-0 flex-1 truncate text-[15px] font-semibold text-foreground">{turns[0].text}</h1>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold",
              busy ? "bg-accent-soft text-accent" : failed ? "bg-danger-soft text-danger" : "bg-success-soft text-success",
            )}
          >
            <span aria-hidden className={cn("size-1.5 rounded-full", busy ? "bg-accent" : failed ? "bg-danger" : "bg-success-solid")} />
            {t(busy ? "home.work.running" : failed ? "home.work.failed" : "home.work.done")}
          </span>
          <button
            type="button"
            onClick={() => {
              setTurns([]);
              setTask(undefined);
              setShowPlan(false);
              router.push("/work");
            }}
            disabled={busy}
            className={cn(chip, "border border-line")}
          >
            <SquarePen aria-hidden />
            {t("home.work.new")}
          </button>
        </div>

        <ol className="m-0 flex list-none flex-col gap-4 p-0" aria-live="polite">
          {turns.map((turn, index) =>
            turn.role === "user" ? (
              <li
                key={index}
                className="max-w-[80%] self-end rounded-2xl bg-background-muted px-4 py-3 text-sm leading-normal text-foreground"
              >
                {turn.text}
              </li>
            ) : (
              <li key={index} className="flex flex-col gap-2.5">
                {!!turn.tools?.length && (
                  <>
                    <button
                      type="button"
                      aria-expanded={showPlan}
                      onClick={() => setShowPlan((open) => !open)}
                      className="inline-flex items-center gap-1.5 self-start text-[13px] text-subtle outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Eye aria-hidden className="size-3.5" />
                      {t("home.work.steps", { n: turn.tools.length })}
                    </button>
                    {showPlan && (
                      <ul className="m-0 list-none rounded-[12px] border border-line p-0">
                        {turn.tools.map((tool, step) => (
                          <li
                            key={step}
                            className="flex items-center gap-2.5 border-t border-line px-3.5 py-2.5 text-[13px] text-muted first:border-t-0"
                          >
                            <Check aria-hidden className="size-4 text-success" />
                            <code className="font-mono">{tool}</code>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
                <p className={cn("m-0 text-sm leading-relaxed whitespace-pre-wrap", turn.degraded ? "text-danger" : "text-foreground")}>
                  {turn.text}
                </p>
                {turn.confirm && (
                  <WorkConfirm
                    call={turn.confirm}
                    busy={busy}
                    onConfirm={() => void settle(index, true)}
                    onCancel={() => void settle(index, false)}
                  />
                )}
                {!turn.degraded && (
                  <button
                    type="button"
                    onClick={() => {
                      setCanvas(index);
                      setShared(false);
                    }}
                    className={cn(chip, "self-start")}
                  >
                    <PanelRight aria-hidden />
                    {t("work.canvas.open")}
                  </button>
                )}
                {!turn.degraded &&
                  (kept[index] ? (
                    <Link href={`/work/pages/${kept[index]}`} className={cn(chip, "self-start text-success")}>
                      <Check aria-hidden />
                      {t("work.pages.kept")}
                    </Link>
                  ) : (
                    <button type="button" onClick={() => void keepPage(index)} className={cn(chip, "self-start")}>
                      <FilePlus2 aria-hidden />
                      {t("work.pages.keep")}
                    </button>
                  ))}
              </li>
            ),
          )}
        </ol>
        {pending && (
          <button type="button" onClick={retry} className={cn(chip, "self-start border border-line")}>
            <RefreshCw aria-hidden />
            {t("home.work.retry")}
          </button>
        )}
        <div ref={end} />

        <div className="sticky bottom-0 bg-background pt-2 pb-3">
          {busy && (
            <div className="-mb-3 flex items-center gap-2 rounded-t-[12px] border border-success-border bg-success-soft px-3.5 pt-2 pb-5 text-[13px] text-success">
              <Eye aria-hidden className="size-3.5" />
              {t("home.work.thinking")}
              <span className="ms-auto font-mono tabular-nums">{elapsed.toFixed(1)}s</span>
            </div>
          )}
          <WorkComposer
            busy={busy}
            onSend={ask}
            onVoiceDenied={voiceDenied}
            placeholder={busy ? t("home.work.queue") : t("home.work.followup")}
            footer={footer}
            skills={skills}
          />
          <p className="m-0 pt-2 text-center text-xs text-subtle">{t("home.work.verify")}</p>
        </div>
      </div>
    </WorkSplit>
  );
}
