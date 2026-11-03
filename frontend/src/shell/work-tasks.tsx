"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Pin, PinOff, Trash2 } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { api, WORK_TASKS_CHANGED, type WorkTask } from "@/shell/api";
import { useI18n } from "@/shared/i18n";

const DOT: Record<WorkTask["status"], string> = { running: "bg-accent", done: "bg-success-solid", failed: "bg-danger" };

/**
 * «Work»'s tasks in its sidebar (backend person/work.go): pinned first, then
 * the latest. A task opens at /work/t/<id>; a row pins, unpins or deletes it.
 * The list reads again whenever the page says a task changed.
 */
export function WorkTaskList({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [tasks, setTasks] = useState<WorkTask[] | null>(null);

  const read = useCallback(() => {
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

  const pin = async (task: WorkTask) => {
    await api.updateWorkTask(task.id, { pinned: !task.pinned }).catch(() => {});
    read();
  };
  const forget = async (task: WorkTask) => {
    await api.forgetWorkTask(task.id).catch(() => {});
    if (pathname === `/work/t/${task.id}`) router.push("/work");
    read();
  };

  if (tasks === null) return null;
  const groups: [string, WorkTask[]][] = [
    [t("home.work.pinned_tasks"), tasks.filter((task) => task.pinned)],
    [t("home.work.tasks"), tasks.filter((task) => !task.pinned)],
  ];
  const action =
    "grid size-7 shrink-0 place-items-center rounded-[6px] text-muted opacity-0 outline-none group-hover:opacity-100 group-focus-within:opacity-100 hover:bg-background-muted hover:text-foreground focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-3.5";

  return (
    <>
      {groups.map(([title, list]) =>
        list.length || (title === t("home.work.tasks") && !tasks.length) ? (
          <section key={title} aria-label={title}>
            <h3 className="m-0 mt-4 border-t border-line px-2.5 pt-3.5 pb-1.5 text-[13px] font-semibold text-muted">{title}</h3>
            {!list.length && <p className="m-0 px-2.5 py-1 text-xs leading-relaxed text-subtle">{t("home.work.no_tasks")}</p>}
            <ul className="m-0 flex list-none flex-col gap-px p-0">
              {list.map((task) => {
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
                      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", DOT[task.status])} />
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
                    <button
                      type="button"
                      onClick={() => void forget(task)}
                      aria-label={`${t("home.work.forget")}: ${task.title}`}
                      className={action}
                    >
                      <Trash2 aria-hidden />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null,
      )}
    </>
  );
}
