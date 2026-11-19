"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useState } from "react";
import { cn } from "@gerege-systems/ui";
import { api, type WorkPageItem, type WorkSchedule, type WorkTask } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { WorkScreen, ui } from "./screen";

/**
 * «Хэрэглээ» (/work/usage): this month's work, counted from the person's own
 * tasks, schedules and pages. The assistant's quota is the organisation's
 * (internal/workspace/quota), which its admin sets.
 */
export function WorkUsage() {
  const { t } = useI18n();
  const [data, setData] = useState<{ tasks: WorkTask[]; schedules: WorkSchedule[]; pages: WorkPageItem[] } | null>(null);
  useEffect(() => {
    void Promise.allSettled([api.workTasks(), api.workSchedules(), api.workPages()]).then(([a, b, c]) =>
      setData({
        tasks: a.status === "fulfilled" ? a.value.items : [],
        schedules: b.status === "fulfilled" ? b.value.items : [],
        pages: c.status === "fulfilled" ? c.value.items : [],
      }),
    );
  }, []);
  const start = new Date();
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  const month = (data?.tasks || []).filter((task) => new Date(task.created_at) >= start);
  const figures = [
    [t("work.usage.tasks"), month.length],
    [t("work.usage.done"), month.filter((task) => task.status === "done").length],
    [t("work.usage.failed"), month.filter((task) => task.status === "failed").length],
    [t("work.usage.scheduled"), month.filter((task) => task.origin === "schedule").length],
    [t("work.usage.pages"), (data?.pages || []).filter((p) => new Date(p.created_at) >= start).length],
  ] as const;
  const top = Math.max(1, ...figures.map(([, n]) => n));
  return (
    <WorkScreen title={t("work.nav.usage")} lede={t("work.usage.lede")}>
      <div className={cn(ui.card, "flex flex-col gap-4 p-5")}>
        {figures.map(([label, n]) => (
          <div key={label} className="flex flex-col gap-1.5">
            <div className="flex text-[13px]">
              <span className="font-semibold text-foreground">{label}</span>
              <span className="ms-auto font-mono text-subtle tabular-nums">{data ? n : "…"}</span>
            </div>
            <div className="h-2 rounded-full bg-background-muted">
              <div className="h-2 rounded-full bg-accent" style={{ width: `${(n / top) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
      <p className="m-0 text-sm text-subtle">{t("work.usage.quota")}</p>
    </WorkScreen>
  );
}
