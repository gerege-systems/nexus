"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Clock, Plus, Trash2 } from "lucide-react";
import { cn } from "@gerege-systems/ui";
import { api, WORK_TASKS_CHANGED, type WorkCadence, type WorkSchedule } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { formatDay, formatTime } from "@/shared/datetime";
import { Failure, WorkScreen, ui } from "./screen";

const CADENCES: WorkCadence[] = ["weekdays", "daily", "weekly", "monthly", "once"];

/** «Хуваарьт ажил» (/work/scheduled, backend person/schedules.go). */
export function WorkSchedules() {
  const { t } = useI18n();
  const router = useRouter();
  const [items, setItems] = useState<WorkSchedule[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [cadence, setCadence] = useState<WorkCadence>("weekdays");
  const [time, setTime] = useState("08:40");
  const [failure, setFailure] = useState("");

  const read = () =>
    api
      .workSchedules()
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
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
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Ulaanbaatar";

  return (
    <WorkScreen
      title={t("work.nav.scheduled")}
      lede={t("work.schedules.lede")}
      action={
        <button type="button" className={ui.primary} onClick={() => setAdding((open) => !open)} aria-expanded={adding}>
          <Plus aria-hidden />
          {t("work.schedules.new")}
        </button>
      }
    >
      {adding && (
        <form
          className={cn(ui.form, "grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))]")}
          onSubmit={(event) => {
            event.preventDefault();
            void attempt(async () => {
              await api.addWorkSchedule({ prompt, cadence, at_time: time, timezone: zone });
              setAdding(false);
              setPrompt("");
            });
          }}
        >
          <div className="col-span-full flex flex-col gap-1.5">
            <label htmlFor="schedule-prompt" className={ui.label}>
              {t("work.schedules.prompt")}
            </label>
            <textarea
              id="schedule-prompt"
              required
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={t("work.schedules.prompt_hint")}
              className={ui.textarea}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="schedule-cadence" className={ui.label}>
              {t("work.schedules.cadence")}
            </label>
            <select id="schedule-cadence" value={cadence} onChange={(e) => setCadence(e.target.value as WorkCadence)} className={ui.input}>
              {CADENCES.map((c) => (
                <option key={c} value={c}>
                  {t(`work.schedules.${c}`)}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="schedule-time" className={ui.label}>
              {t("work.schedules.time")}
            </label>
            <input id="schedule-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={ui.input} />
          </div>
          <div className="col-span-full flex gap-2">
            <button type="submit" className={ui.primary}>
              {t("work.common.save")}
            </button>
            <button type="button" className={ui.ghost} onClick={() => setAdding(false)}>
              {t("work.common.cancel")}
            </button>
          </div>
        </form>
      )}
      <Failure text={failure} />
      {items && !items.length && <p className="m-0 text-sm text-subtle">{t("work.common.empty")}</p>}
      {!!items?.length && (
        <ul className={cn(ui.card, "m-0 list-none p-0")}>
          {items.map((s) => (
            <li key={s.id} className={cn(ui.row, "min-h-[88px]")}>
              <span aria-hidden className={cn(ui.icon, !s.enabled && "bg-background-muted text-subtle")}>
                <Clock />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="truncate font-semibold text-foreground" title={s.prompt}>
                  {s.prompt.split("\n")[0]}
                </span>
                <span className="text-xs text-subtle">
                  {t(`work.schedules.${s.cadence}`)} {s.at_time} ·{" "}
                  {t("work.schedules.next_lower", {
                    when: s.enabled && s.next_run_at ? `${formatDay(new Date(s.next_run_at))} ${formatTime(new Date(s.next_run_at))}` : "—",
                  })}
                </span>
              </span>
              {s.last_task && (
                <Link href={`/work/t/${s.last_task}`} className="text-sm font-semibold text-accent no-underline hover:underline">
                  {t("work.schedules.last")}
                </Link>
              )}
              <button
                type="button"
                className={ui.btn}
                onClick={() =>
                  void attempt(async () => {
                    const task = await api.runWorkSchedule(s.id);
                    window.dispatchEvent(new Event(WORK_TASKS_CHANGED));
                    router.push(`/work/t/${task.id}`);
                  })
                }
              >
                {t("work.schedules.run_now")}
              </button>
              <label className="flex w-[104px] cursor-pointer items-center gap-2 text-[13px] text-muted">
                <input
                  type="checkbox"
                  checked={s.enabled}
                  onChange={(e) => void attempt(() => api.switchWorkSchedule(s.id, e.target.checked))}
                  className="size-[18px] accent-accent"
                />
                {s.enabled ? t("work.schedules.on") : t("work.schedules.stopped")}
              </label>
              <button
                type="button"
                className={ui.ghost}
                aria-label={`${t("work.common.delete")}: ${s.prompt}`}
                onClick={() => void attempt(() => api.deleteWorkSchedule(s.id))}
              >
                <Trash2 aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </WorkScreen>
  );
}
