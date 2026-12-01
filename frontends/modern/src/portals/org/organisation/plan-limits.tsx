"use client";

/**
 * «Багц ба хязгаар» (/org/settings/plan): the limits the platform's operator set and where the
 * organisation stands against each (GET /tenant/plan). Read only: paying is an app's business, not
 * the core's.
 */

import React, { useEffect, useState } from "react";
import { Bot, HardDrive, Users } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

import { BoardSide, Named, SideFacts, SideNote, useBoardSide } from "@/shared/board-side";
import { describeError } from "@/shared/api/error";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { planApi } from "./api";

type Plan = Awaited<ReturnType<typeof planApi.get>>;

const ICONS: Record<string, React.ReactNode> = { users: <Users />, storage_mb: <HardDrive />, ai_calls: <Bot /> };
const card = "flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-[22px]";

export function PlanLimits() {
  const { t } = useI18n();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    planApi.get().then(setPlan, (err) => setFailed(describeError(err, t)));
  }, [t]);

  const slot = useBoardSide();
  // The limits at four fifths or past them: what to watch.
  const near = (plan?.limits ?? []).filter((l) => l.max !== null && l.max > 0 && l.used / l.max >= 0.8);
  const note = plan ? `${t(plan.hard ? "core.plan.hard" : "core.plan.soft")} ${t("core.plan.note")}` : "";

  const amount = (metric: string, n: number) =>
    metric === "storage_mb" ? (n >= 1024 ? `${(n / 1024).toFixed(1)} GB` : `${n} MB`) : n.toLocaleString();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
          <Named>{t("core.plan.title")}</Named>
        </h1>
        <span className="text-[13.5px] text-subtle">{t("core.plan.sub")}</span>
      </div>
      {failed ? <Alert variant="danger">{failed}</Alert> : null}

      <div className="grid gap-4 md:grid-cols-3">
        {(plan?.limits ?? []).map((l) => {
          const share = l.max ? Math.min(100, Math.round((l.used / l.max) * 100)) : 0;
          const over = l.max !== null && l.used > l.max;
          return (
            <section key={l.metric} className={card}>
              <span className="flex items-center gap-2.5">
                <span className="grid size-10 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:size-[18px]">
                  {ICONS[l.metric]}
                </span>
                <b className="text-[15px]">{t(`core.plan.${l.metric}` as TranslationKey)}</b>
              </span>
              <span className="text-[26px] font-extrabold tracking-[-0.02em]">
                {l.max === null
                  ? amount(l.metric, l.used)
                  : t("core.plan.of", { used: amount(l.metric, l.used), max: amount(l.metric, l.max) })}
              </span>
              {l.max === null ? (
                <span className="text-[13px] font-semibold text-subtle">{t("core.plan.unlimited")}</span>
              ) : (
                <span
                  role="progressbar"
                  aria-valuenow={share}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={t(`core.plan.${l.metric}` as TranslationKey)}
                  className="h-2 overflow-hidden rounded-full bg-background-muted"
                >
                  <span
                    className={cn("block h-full rounded-full", over ? "bg-danger" : share >= 80 ? "bg-warning" : "bg-accent")}
                    style={{ width: `${share}%` }}
                  />
                </span>
              )}
            </section>
          );
        })}
      </div>

      {plan && !slot ? (
        <section className={card}>
          <span className="flex items-baseline justify-between gap-3">
            <b className="text-[15px]">{t("core.plan.actions")}</b>
            <span className="text-[20px] font-extrabold">{plan.actions_this_month.toLocaleString()}</span>
          </span>
          <p className="m-0 text-[13px] leading-snug text-subtle">{note}</p>
        </section>
      ) : null}
      {/* On a computer the right panel watches the limits: what is near or over one, and what happens then. */}
      {plan && slot ? (
        <BoardSide title={t("core.plan.side")} sub={t("core.plan.side_sub")}>
          {near.length ? (
            <ul className="m-0 flex list-none flex-col divide-y divide-line p-0">
              {near.map((l) => (
                <li key={l.metric} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="text-foreground">{t(`core.plan.${l.metric}` as TranslationKey)}</span>
                  <b className={l.used > l.max! ? "text-danger" : "text-warning"}>{Math.round((l.used / l.max!) * 100)}%</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 text-sm text-subtle">{t("core.plan.none_near")}</p>
          )}
          <SideFacts rows={[[t("core.plan.actions"), plan.actions_this_month.toLocaleString()]]} />
          <SideNote>{note}</SideNote>
        </BoardSide>
      ) : null}
    </div>
  );
}
