"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";
import { api, type WorkPageItem, type WorkTask } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import { receivedApi, type Received } from "@/features/received/api";
import { Failure, WorkScreen, ui } from "./screen";

type Kind = "doc" | "table" | "media";
type Filter = "all" | Kind;
interface Result {
  id: string;
  title: string;
  kind: Kind;
  at: string;
  /** The task it came from, or the assistant that sent it. */
  from: { label: string; href?: string };
  body: () => Promise<string>;
}

/** A markdown table's rows as CSV: the separator row dropped, every cell quoted. */
export function tableToCSV(markdown: string): string {
  return markdown
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("|") && !/^\|[\s:|-]+\|$/.test(line))
    .map((line) =>
      line
        .slice(1, line.endsWith("|") ? -1 : undefined)
        .split("|")
        .map((cell) => `"${cell.trim().replace(/"/g, '""')}"`)
        .join(","),
    )
    .join("\n");
}

function save(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * «Үр дүн (файлууд)» (/work/results): what the tasks produced, in one place —
 * the pages kept from answers and what the person's AI assistants sent. A
 * table downloads as CSV, the rest as Markdown.
 */
export function WorkResults() {
  const { t } = useI18n();
  const [results, setResults] = useState<Result[] | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [failure, setFailure] = useState("");

  useEffect(() => {
    const none = { items: [] };
    void Promise.all([
      api.workPages().catch(() => none as { items: WorkPageItem[] }),
      receivedApi.list().catch(() => none as { items: Received[] }),
      api.workTasks().catch(() => none as { items: WorkTask[] }),
    ]).then(([pages, received, tasks]) => {
      const task = new Map(tasks.items.map((item) => [item.id, item.title]));
      setResults(
        [
          ...pages.items.map((p): Result => ({
            id: `page:${p.id}`,
            title: p.title,
            kind: p.kind === "table" ? "table" : "doc",
            at: p.updated_at,
            from: p.task_id ? { label: task.get(p.task_id) || t("work.results.a_task"), href: `/work/t/${p.task_id}` } : { label: "—" },
            body: async () => (await api.workPage(p.id)).body || "",
          })),
          ...received.items.map((r): Result => ({
            id: `received:${r.id}`,
            title: r.title,
            kind: r.kind === "table" ? "table" : "doc",
            at: r.created_at,
            from: { label: r.source, href: `/account/received/${r.id}` },
            body: async () => (await receivedApi.get(r.id)).body || "",
          })),
        ].sort((a, b) => b.at.localeCompare(a.at)),
      );
    });
  }, [t]);

  const download = async (item: Result) => {
    setFailure("");
    try {
      const body = await item.body();
      if (item.kind === "table") save(`${item.title}.csv`, tableToCSV(body), "text/csv;charset=utf-8");
      else save(`${item.title}.md`, body, "text/markdown;charset=utf-8");
    } catch {
      setFailure(t("work.common.failed"));
    }
  };

  const words = query.trim().toLowerCase();
  const list = (results || []).filter(
    (item) => (filter === "all" || item.kind === filter) && (!words || item.title.toLowerCase().includes(words)),
  );
  const badge = (kind: Kind) => (kind === "table" ? "CSV" : kind === "media" ? "MP4" : "MD");

  return (
    <WorkScreen title={t("work.results.title")} lede={t("work.results.lede")}>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("work.results.search")}
          aria-label={t("work.results.search")}
          className={cn(ui.input, "min-w-[220px] flex-1")}
        />
        {(["all", "doc", "table", "media"] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={ui.chip(filter === f)}>
            {t(`work.results.filter_${f}`)}
          </button>
        ))}
      </div>
      <Failure text={failure} />
      <div className={cn(ui.card, "overflow-x-auto")}>
        <table className="w-full min-w-[560px] border-collapse text-sm">
          <thead>
            <tr className="text-start text-xs text-subtle">
              <th className="px-[18px] py-3 text-start font-semibold">{t("work.results.col_name")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("work.results.col_task")}</th>
              <th className="px-3 py-3 text-start font-semibold">{t("work.results.col_date")}</th>
              <th className="px-[18px] py-3" />
            </tr>
          </thead>
          <tbody>
            {list.map((item) => (
              <tr key={item.id} className="border-t border-line">
                <td className="px-[18px] py-3">
                  <span className="flex items-center gap-3">
                    <span
                      aria-hidden
                      className="grid h-7 w-9 shrink-0 place-items-center rounded-[6px] bg-accent-soft text-[10px] font-bold text-accent"
                    >
                      {badge(item.kind)}
                    </span>
                    <b className="min-w-0 truncate font-semibold text-foreground">{item.title}</b>
                  </span>
                </td>
                <td className="px-3 py-3">
                  {item.from.href ? (
                    <Link href={item.from.href} className="text-accent no-underline hover:underline">
                      {item.from.label}
                    </Link>
                  ) : (
                    <span className="text-subtle">{item.from.label}</span>
                  )}
                </td>
                <td className="px-3 py-3 whitespace-nowrap text-muted">{formatMoment(item.at)}</td>
                <td className="px-[18px] py-3 text-end">
                  <button
                    type="button"
                    className={ui.small}
                    onClick={() => void download(item)}
                    aria-label={`${t("work.results.download")}: ${item.title}`}
                  >
                    {t("work.results.download")}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {results && !list.length && <p className="m-0 border-t border-line px-[18px] py-6 text-sm text-subtle">{t("work.results.none")}</p>}
      </div>
    </WorkScreen>
  );
}
