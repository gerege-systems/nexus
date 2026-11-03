"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, FileText, Link2, Trash2 } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { api, type WorkPageItem } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatDay } from "@/shared/datetime";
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
  const { t } = useI18n();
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

  return (
    <WorkScreen title={t("work.nav.pages")} lede={t("work.pages.lede")}>
      <Failure text={failure} />
      {pages && !pages.length && <p className="m-0 text-sm text-subtle">{t("work.pages.none")}</p>}
      <ul className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-4 p-0">
        {(pages || []).map((p) => (
          <li key={p.id} className={cn(ui.card, "flex flex-col overflow-hidden")}>
            <Link
              href={`/work/pages/${p.id}`}
              className="flex h-28 items-center justify-center bg-background-muted text-subtle no-underline"
            >
              <FileText aria-hidden className="size-8" />
            </Link>
            <div className="flex flex-col gap-2.5 p-4">
              <Link href={`/work/pages/${p.id}`} className="truncate font-semibold text-foreground no-underline hover:underline">
                {p.title}
              </Link>
              <span className="text-xs text-subtle">{formatDay(new Date(p.updated_at))}</span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className={ui.small}
                  onClick={() => void attempt(() => api.updateWorkPage(p.id, { visibility: p.visibility === "link" ? "private" : "link" }))}
                >
                  {p.visibility === "link" ? t("work.pages.link") : t("work.pages.private")}
                </button>
                {p.visibility === "link" && (
                  <button
                    type="button"
                    className={ui.small}
                    onClick={() => void copy(shareURL(p.share_token)).then((ok) => ok && setCopied(p.id))}
                  >
                    <Link2 aria-hidden />
                    {copied === p.id ? t("work.common.copied") : t("work.pages.copy_link")}
                  </button>
                )}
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
          <label htmlFor="page-body" className="sr-only">
            {page.title}
          </label>
          <textarea
            id="page-body"
            rows={18}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className={cn(ui.textarea, "font-mono")}
          />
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
