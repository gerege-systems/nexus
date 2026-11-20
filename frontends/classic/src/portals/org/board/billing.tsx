"use client";

/**
 * «Төлбөр, багц» of the organisation's settings (/board/org/settings/billing): the limits the
 * platform's operator set and where the organisation stands against each (GET /tenant/plan). Read
 * only: paying is an app's business, not the core's.
 */

import React, { useEffect, useState } from "react";
import { Bot, HardDrive, Users } from "lucide-react";
import { Alert, cn } from "@gerege-systems/ui";

import { describeError } from "@/shared/api/error";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { boardApi } from "../../me/board/api";

type Plan = Awaited<ReturnType<typeof boardApi.organisationPlan>>;

const ICONS: Record<string, React.ReactNode> = { users: <Users />, storage_mb: <HardDrive />, ai_calls: <Bot /> };
const card = "flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-[22px]";

export function BoardBilling() {
  const { t } = useI18n();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    boardApi.organisationPlan().then(setPlan, (err) => setFailed(describeError(err, t)));
  }, [t]);

  const amount = (metric: string, n: number) =>
    metric === "storage_mb" ? (n >= 1024 ? `${(n / 1024).toFixed(1)} GB` : `${n} MB`) : n.toLocaleString();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.billing.title")}</h1>
        <span className="text-[13.5px] text-subtle">{t("board.billing.sub")}</span>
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
                <b className="text-[15px]">{t(`board.billing.${l.metric}` as TranslationKey)}</b>
              </span>
              <span className="text-[26px] font-extrabold tracking-[-0.02em]">
                {l.max === null
                  ? amount(l.metric, l.used)
                  : t("board.billing.of", { used: amount(l.metric, l.used), max: amount(l.metric, l.max) })}
              </span>
              {l.max === null ? (
                <span className="text-[13px] font-semibold text-subtle">{t("board.billing.unlimited")}</span>
              ) : (
                <span
                  role="progressbar"
                  aria-valuenow={share}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={t(`board.billing.${l.metric}` as TranslationKey)}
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

      {plan ? (
        <section className={card}>
          <span className="flex items-baseline justify-between gap-3">
            <b className="text-[15px]">{t("board.billing.actions")}</b>
            <span className="text-[20px] font-extrabold">{plan.actions_this_month.toLocaleString()}</span>
          </span>
          <p className="m-0 text-[13px] leading-snug text-subtle">
            {t(plan.hard ? "board.billing.hard" : "board.billing.soft")} {t("board.billing.note")}
          </p>
        </section>
      ) : null}
    </div>
  );
}
