"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Link2, Plus, Trash2 } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { api, type WorkPageItem } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatDay, relativeDate } from "@/shared/datetime";
import { renderMarkdown, withoutTitle } from "@/features/received/markdown";
import "@/features/received/received.css";
import { Failure, WorkScreen, ui } from "./screen";

const shareURL = (token: string) => `${window.location.origin}/p/${token}`;

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** «Миний хуудсууд» (/work/pages, backend person/work_tools.go): answers kept as pages. */
export function WorkPages() {
  const { t, locale } = useI18n();
  const router = useRouter();
  const [pages, setPages] = useState<WorkPageItem[] | null>(null);
  const [copied, setCopied] = useState("");
  const [failure, setFailure] = useState("");
  const read = () =>
    api
      .workPages()
      .then((r) => setPages(r.items))
      .catch(() => setPages([]));
  useEffect(() => {
    void read();
  }, []);
  const attempt = async (step: () => Promise<unknown>) => {
    setFailure("");
    try {
      await step();
      await read();
    } catch {
      setFailure(t("work.common.failed"));
    }
  };

  // «Засуулах» and «Шинэ хууд»: the assistant does it, in a task of its own.
  const handTo = (words: string) => router.push(`/work?ask=${encodeURIComponent(words)}`);
  const shareLink = (p: WorkPageItem) =>
    attempt(async () => {
      if (p.visibility !== "link") await api.updateWorkPage(p.id, { visibility: "link" });
      if (await copy(shareURL(p.share_token))) setCopied(p.id);
    });

  return (
    <WorkScreen
      title={t("work.nav.pages")}
      lede={t("work.pages.lede")}
      action={
        <button type="button" className={ui.primary} onClick={() => handTo(t("work.pages.new_ask"))}>
          <Plus aria-hidden />
          {t("work.pages.new")}
        </button>
      }
    >
      <Failure text={failure} />
      {pages && !pages.length && (
        <div className={cn(ui.card, "flex flex-col items-center gap-3 px-6 py-12 text-center")}>
          <p className="m-0 max-w-[460px] text-sm text-muted">{t("work.pages.none")}</p>
          <button type="button" className={ui.btn} onClick={() => handTo(t("work.pages.new_ask"))}>
            <Plus aria-hidden />
            {t("work.pages.new")}
          </button>
        </div>
      )}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 p-0">
        {(pages || []).map((p) => (
          <li key={p.id} className={cn(ui.card, "flex flex-col overflow-hidden")}>
            {/* A sketch of a page, not its picture: a heading, a line, three blocks. */}
            <Link
              href={`/work/pages/${p.id}`}
              aria-label={p.title}
              className="flex h-[150px] flex-col gap-2.5 border-b border-line bg-background-muted p-4 no-underline"
            >
              <span aria-hidden className="h-2.5 w-2/5 rounded-full bg-accent-soft" />
              <span aria-hidden className="h-2 w-3/4 rounded-full bg-line" />
              <span aria-hidden className="mt-1.5 grid flex-1 grid-cols-3 gap-2">
                <span className="rounded-[8px] bg-surface" />
                <span className="rounded-[8px] bg-surface" />
                <span className="rounded-[8px] bg-surface" />
              </span>
            </Link>
            <div className="flex flex-col gap-3 p-4">
              <div className="flex min-w-0 flex-col gap-0.5">
                <Link href={`/work/pages/${p.id}`} className="truncate font-semibold text-foreground no-underline hover:underline">
                  {p.title}
                </Link>
                <span className="truncate text-xs text-subtle">
                  {t("work.pages.mine")} · {t("work.pages.updated", { when: relativeDate(p.updated_at, "", locale).toLowerCase() })}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={ui.small}
                  onClick={() => void attempt(() => api.updateWorkPage(p.id, { visibility: p.visibility === "link" ? "private" : "link" }))}
                >
                  {p.visibility === "link" ? t("work.pages.link") : t("work.pages.private")}
                </button>
                <button type="button" className={cn(ui.small, "border-transparent bg-background-muted")} onClick={() => void shareLink(p)}>
                  <Link2 aria-hidden />
                  {copied === p.id ? t("work.common.copied") : t("work.pages.copy_link")}
                </button>
                <button
                  type="button"
                  className={cn(ui.ghost, "text-accent")}
                  onClick={() => handTo(t("work.pages.edit_ask", { title: p.title }))}
                >
                  {t("work.pages.revise")}
                </button>
                <button
                  type="button"
                  className={cn(ui.ghost, "ms-auto")}
                  aria-label={`${t("work.common.delete")}: ${p.title}`}
                  onClick={() => void attempt(() => api.deleteWorkPage(p.id))}
                >
                  <Trash2 aria-hidden />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </WorkScreen>
  );
}

/** One kept page (/work/pages/<id>): read, or edited in place. */
export function WorkPageView({ id }: { id: string }) {
  const { t } = useI18n();
  const bodyId = useId();
  const router = useRouter();
  const [page, setPage] = useState<WorkPageItem | null>(null);
  const [missing, setMissing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [failure, setFailure] = useState("");
  useEffect(() => {
    api
      .workPage(id)
      .then(setPage)
      .catch(() => setMissing(true));
  }, [id]);

  if (missing) return <WorkScreen title={t("work.pages.not_shared")}>{null}</WorkScreen>;
  if (!page) return null;
  return (
    <WorkScreen
      title={page.title}
      lede={formatDay(new Date(page.updated_at))}
      action={
        <div className="flex flex-wrap gap-2">
          {page.task_id && (
            <Link href={`/work/t/${page.task_id}`} className={ui.small}>
              {t("work.pages.from_task")}
            </Link>
          )}
          <button
            type="button"
            className={ui.small}
            onClick={() => {
              setDraft(page.body || "");
              setEditing((open) => !open);
            }}
          >
            {t("work.pages.edit")}
          </button>
          <button
            type="button"
            className={ui.small}
            onClick={() =>
              void api
                .deleteWorkPage(page.id)
                .then(() => router.push("/work/pages"))
                .catch(() => setFailure(t("work.common.failed")))
            }
          >
            <Trash2 aria-hidden />
            {t("work.common.delete")}
          </button>
        </div>
      }
    >
      <Link href="/work/pages" className={cn(ui.ghost, "self-start")}>
        <ArrowLeft aria-hidden />
        {t("work.nav.pages")}
      </Link>
      <Failure text={failure} />
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void api
              .updateWorkPage(page.id, { body: draft })
              .then((next) => {
                setPage(next);
                setEditing(false);
              })
              .catch(() => setFailure(t("work.common.failed")));
          }}
        >
          <Field>
            <FieldLabel htmlFor={bodyId} className="sr-only">
              {page.title}
            </FieldLabel>
            <Textarea id={bodyId} rows={18} value={draft} onChange={(e) => setDraft(e.target.value)} className="font-mono" />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={ui.primary}>
              {t("work.common.save")}
            </button>
            <button type="button" className={ui.ghost} onClick={() => setEditing(false)}>
              {t("work.common.cancel")}
            </button>
          </div>
        </form>
      ) : (
        <article className={cn(ui.card, "p-6")}>
          {/* Escaped and link-checked in features/received/markdown.ts. */}
          <div className="received-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(withoutTitle(page.body || "", page.title)) }} />
        </article>
      )}
    </WorkScreen>
  );
}

/** A page read by its link (/p/<token>): no session, nothing but the page. */
export function SharedWorkPage({ token }: { token: string }) {
  const { t } = useI18n();
  const [page, setPage] = useState<{ title: string; body: string; updated_at: string } | null>(null);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    api
      .sharedWorkPage(token)
      .then(setPage)
      .catch(() => setMissing(true));
  }, [token]);
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[820px] flex-col gap-4 px-4 py-10 sm:px-8">
      <p className="m-0 text-xs font-semibold text-subtle">{t("work.pages.shared_by")}</p>
      {missing && <p className="m-0 text-base text-foreground">{t("work.pages.not_shared")}</p>}
      {page && (
        <>
          <h1 className="m-0 text-3xl font-bold tracking-[-0.02em] text-balance text-foreground">{page.title}</h1>
          <p className="m-0 text-sm text-subtle">{formatDay(new Date(page.updated_at))}</p>
          <div className="received-md" dangerouslySetInnerHTML={{ __html: renderMarkdown(withoutTitle(page.body, page.title)) }} />
        </>
      )}
    </main>
  );
}
