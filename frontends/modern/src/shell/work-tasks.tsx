"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, Folder, ListFilter, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api, WORK_TASKS_CHANGED, type WorkChannel, type WorkProject, type WorkTask } from "@/shell/api";
import { WorkProjectDialog } from "@/shell/work-project-dialog";
import { useI18n } from "@/shared/i18n";

// Running and failed are filled; a finished one is an empty ring.
const DOT: Record<WorkTask["status"], string> = { running: "bg-accent", done: "border-[1.5px] border-subtle", failed: "bg-danger" };
// The filter's four rows and the choices of each (the design's «Бүлэглэх · Эрэмбэлэх · Төлөв · Сүүлийн үйлдэл»).
const FILTERS = {
  group: ["project", "pinned", "none"],
  sort: ["recent", "name", "created"],
  status: ["all", "running", "failed", "done"],
  since: ["all", "today", "week", "month"],
} as const;
type Filters = { [K in keyof typeof FILTERS]: (typeof FILTERS)[K][number] };
const DAYS = { all: Infinity, today: 1, week: 7, month: 30 } as const;

/**
 * The lower half of «Work»'s sidebar (the Nexus Work design): two tabs.
 * «Ажлууд» — the person's tasks, pinned ones apart, each with its state; the
 * filter groups, sorts and narrows them by state and by when they last moved. «Сувгууд» — the message channels they
 * connected, and the way to connect one. A task opens at /work/t/<id>; a row
 * pins, unpins or deletes it. The list reads again whenever a task changes.
 */
export function WorkTaskList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [tab, setTab] = useState<"tasks" | "channels">("tasks");
  const [filters, setFilters] = useState<Filters>({ group: "project", sort: "recent", status: "all", since: "all" });
  const [tasks, setTasks] = useState<WorkTask[] | null>(null);
  const [channels, setChannels] = useState<WorkChannel[] | null>(null);
  const [projects, setProjects] = useState<WorkProject[]>([]);
  const [making, setMaking] = useState(false);
  const [folded, setFolded] = useState<string[]>([]);

  const read = useCallback(() => {
    void api
      .workProjects()
      .then((r) => setProjects(Array.isArray(r?.items) ? r.items : []))
      .catch(() => {});
    void api
      .workTasks()
      .then((r) => setTasks(Array.isArray(r?.items) ? r.items : []))
      .catch(() => setTasks((list) => list ?? []));
  }, []);
  useEffect(() => {
    read();
    window.addEventListener(WORK_TASKS_CHANGED, read);
    return () => window.removeEventListener(WORK_TASKS_CHANGED, read);
  }, [read]);
  useEffect(() => {
    if (tab !== "channels") return;
    void api
      .workChannels()
      .then((r) => setChannels(Array.isArray(r?.items) ? r.items : []))
      .catch(() => setChannels([]));
  }, [tab]);

  const pin = async (task: WorkTask) => {
    await api.updateWorkTask(task.id, { pinned: !task.pinned }).catch(() => {});
    read();
  };
  const forget = async (task: WorkTask) => {
    await api.forgetWorkTask(task.id).catch(() => {});
    if (pathname === `/work/t/${task.id}`) router.push("/work");
    read();
  };

  const tabClass = (on: boolean) =>
    cn(
      "-mb-px h-9 border-b-2 bg-transparent px-0 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
      on ? "border-foreground text-foreground" : "border-transparent text-subtle hover:text-muted",
    );
  const heading = "m-0 flex items-center px-2.5 pt-3.5 pb-1.5 text-[13px] font-semibold text-muted";
  const row =
    "flex min-h-9 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-start text-sm text-foreground no-underline outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring";
  const action =
    "grid size-7 shrink-0 place-items-center rounded-[6px] text-muted opacity-0 outline-none group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-background-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5";
  const now = Date.now();
  const shown = (tasks || [])
    .filter((task) => filters.status === "all" || task.status === filters.status)
    // An unreadable time is not old: it stays.
    .filter((task) => !(now - Date.parse(task.updated_at) > DAYS[filters.since] * 86_400_000))
    .sort((a, b) =>
      filters.sort === "name"
        ? a.title.localeCompare(b.title)
        : filters.sort === "created"
          ? (b.created_at || "").localeCompare(a.created_at || "")
          : (b.updated_at || "").localeCompare(a.updated_at || ""),
    );
  const groups: [string, WorkTask[]][] =
    filters.group === "project"
      ? [[t("home.work.chats"), shown.filter((task) => !task.project_id)]]
      : filters.group === "pinned"
        ? [
            [t("home.work.pinned_tasks"), shown.filter((task) => task.pinned)],
            [t("home.work.chats"), shown.filter((task) => !task.pinned)],
          ]
        : [[t("home.work.chats"), shown]];
  const taskRow = (task: WorkTask) => {
    const active = pathname === `/work/t/${task.id}`;
    return (
      <li key={task.id} className="group flex items-center gap-0.5">
        <Link
          href={`/work/t/${task.id}`}
          onClick={onNavigate}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex min-h-9 min-w-0 flex-1 items-center gap-2 rounded-[8px] px-2.5 text-[13px] text-foreground no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring",
            active ? "bg-surface font-semibold" : "hover:bg-accent-soft",
          )}
        >
          <span aria-hidden className={cn("size-[7px] shrink-0 rounded-full", DOT[task.status])} />
          <span className="min-w-0 flex-1 truncate">{task.title}</span>
        </Link>
        <button
          type="button"
          onClick={() => void pin(task)}
          aria-label={`${task.pinned ? t("home.work.unpin") : t("home.work.pin")}: ${task.title}`}
          className={action}
        >
          {task.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}
        </button>
        <button type="button" onClick={() => void forget(task)} aria-label={`${t("home.work.forget")}: ${task.title}`} className={action}>
          <Trash2 aria-hidden />
        </button>
      </li>
    );
  };
  const badge = "grid size-5 shrink-0 place-items-center rounded-[6px] bg-accent-soft text-[10px] font-bold text-accent";

  return (
    <div className="mt-4 flex flex-col">
      <div role="tablist" aria-label={t("home.work.tasks")} className="flex items-end gap-4 border-b border-line px-2.5">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "tasks"}
          onClick={() => setTab("tasks")}
          className={tabClass(tab === "tasks")}
        >
          {t("home.work.tasks")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "channels"}
          onClick={() => setTab("channels")}
          className={tabClass(tab === "channels")}
        >
          {t("work.nav.channels_tab")}
        </button>
      </div>

      {tab === "tasks" ? (
        <>
          {filters.group === "project" && (
            <section aria-label={t("home.work.projects")}>
              <h3 className={heading}>
                {t("home.work.projects")}
                <button
                  type="button"
                  onClick={() => setMaking(true)}
                  aria-label={t("home.work.project.new_title")}
                  className="ms-auto grid size-6 place-items-center rounded-[6px] text-muted hover:bg-accent-soft [&_svg]:size-3.5"
                >
                  <Plus aria-hidden />
                </button>
              </h3>
              {!projects.length && <p className="m-0 px-2.5 py-1 text-[13px] text-subtle">{t("home.work.no_projects")}</p>}
              {projects.map((project) => (
                <div key={project.id}>
                  <Link href={`/work?project=${project.id}`} onClick={onNavigate} className={row}>
                    <Folder aria-hidden className="size-4 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate">{project.name}</span>
                  </Link>
                  <ul className="m-0 ms-5 flex list-none flex-col gap-px p-0">
                    {shown.filter((task) => task.project_id === project.id).map(taskRow)}
                  </ul>
                </div>
              ))}
            </section>
          )}
          {groups.map(
            ([title, list]) =>
              (list.length || title === t("home.work.chats")) && (
                <section key={title} aria-label={title}>
                  <h3 className={heading}>
                    <button
                      type="button"
                      aria-expanded={!folded.includes(title)}
                      onClick={() => setFolded((all) => (all.includes(title) ? all.filter((x) => x !== title) : [...all, title]))}
                      className="inline-flex items-center gap-1 bg-transparent p-0 text-[13px] font-semibold text-muted outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {title}
                      <ChevronDown aria-hidden className={cn("size-3.5 transition-transform", folded.includes(title) && "-rotate-90")} />
                    </button>
                    {title === groups.at(-1)?.[0] && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            aria-label={t("home.work.filter")}
                            className="ms-auto grid size-7 place-items-center rounded-[6px] text-muted outline-none hover:bg-accent-soft focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4"
                          >
                            <ListFilter aria-hidden />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-60 rounded-[14px] p-1.5">
                          {(Object.keys(FILTERS) as (keyof Filters)[]).map((key, index) => (
                            <React.Fragment key={key}>
                              {index === 2 && <DropdownMenuSeparator />}
                              <DropdownMenuSub>
                                <DropdownMenuSubTrigger className="min-h-10 rounded-[8px] px-2.5 text-sm">
                                  {t(`home.work.filter.${key}`)}
                                  <span className="ms-auto text-xs text-subtle">{t(`home.work.filter.${key}.${filters[key]}`)}</span>
                                </DropdownMenuSubTrigger>
                                <DropdownMenuSubContent className="w-48 rounded-[14px] p-1.5">
                                  {FILTERS[key].map((value) => (
                                    <DropdownMenuItem
                                      key={value}
                                      role="menuitemradio"
                                      aria-checked={filters[key] === value}
                                      onSelect={() => setFilters((f) => ({ ...f, [key]: value }))}
                                      className="min-h-9 rounded-[8px] px-2.5 text-sm"
                                    >
                                      {t(`home.work.filter.${key}.${value}`)}
                                      {filters[key] === value && <span className="ms-auto text-success">✓</span>}
                                    </DropdownMenuItem>
                                  ))}
                                </DropdownMenuSubContent>
                              </DropdownMenuSub>
                            </React.Fragment>
                          ))}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </h3>
                  {!folded.includes(title) && tasks && !list.length && (
                    <p className="m-0 px-2.5 py-1 text-xs leading-relaxed text-subtle">{t("home.work.no_tasks")}</p>
                  )}
                  <ul className="m-0 flex list-none flex-col gap-px p-0">{!folded.includes(title) && list.map(taskRow)}</ul>
                </section>
              ),
          )}
        </>
      ) : (
        <section aria-label={t("work.nav.channels_tab")} className="flex flex-col gap-px pt-2">
          {(channels || [])
            .filter((c) => c.status === "connected")
            .map((c) => (
              <Link key={c.id} href="/work/channels" onClick={onNavigate} className={row}>
                <span aria-hidden className={badge}>
                  TG
                </span>
                <span className="min-w-0 flex-1 truncate">Telegram · {c.display_name}</span>
              </Link>
            ))}
          {channels && !channels.some((c) => c.status === "connected") && (
            <p className="m-0 px-2.5 py-1 text-xs leading-relaxed text-subtle">{t("home.work.no_channels")}</p>
          )}
          <Link href="/work/channels" onClick={onNavigate} className={cn(row, "text-[13px] text-muted")}>
            + {t("home.work.connect_channel")}
          </Link>
        </section>
      )}
      <WorkProjectDialog open={making} onOpenChange={setMaking} onMade={read} />
    </div>
  );
}
