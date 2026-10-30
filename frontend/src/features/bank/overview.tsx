"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import type { ReactNode } from "react";
import { Alert, Button, Card, IconButton, Select, SelectContent, SelectItem, SelectTrigger, cn } from "@gerege-systems/ui";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  Eye,
  EyeOff,
  FileText,
  HandCoins,
  PiggyBank,
  Receipt,
  Scale,
  Send,
  Wallet,
} from "lucide-react";
import { useI18n } from "@/shared/i18n";
import type { WalletPeriod, WalletSummary, WalletTransaction } from "@/features/bank/api";
import { appear } from "@/shared/motion";
import { IconChip, PillAction, StatCard } from "@/shared/card-parts";
import { ChangeBadge } from "./parts";
import { money, percentChange } from "./format";
import { TransactionRow } from "./transactions";

export type Period = "month" | "previous_month";

/** The reference's period picker ("This month"): which month every figure is for. */
export function PeriodSelect({ period, onPeriod }: { period: Period; onPeriod: (period: Period) => void }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-2">
      <CalendarDays className="size-4 text-muted" aria-hidden />
      <Select value={period} onValueChange={(value) => onPeriod(value as Period)}>
        <SelectTrigger size="sm" aria-label={t("bank.period.label")} className="w-40 rounded-full!" />
        <SelectContent>
          <SelectItem value="month">{t("bank.period.this_month")}</SelectItem>
          <SelectItem value="previous_month">{t("bank.period.last_month")}</SelectItem>
        </SelectContent>
      </Select>
    </span>
  );
}

/**
 * The overview tab: the balance with its three ways to move money, the
 * month's income, expenses and net, the monthly report cards, and the last
 * few movements.
 *
 * Two halves, each exported on its own, because the person's home
 * (/account/dashboard, src/features/home) draws the same cards at its top when the
 * wallet is installed and puts the movements beside its own activity rather
 * than under the cards.
 */
export function Overview({
  summary,
  activity,
  recent,
  period,
  hidden,
  onToggleHidden,
  onPeriod,
  onReceive,
  onSend,
  onRequest,
  onSeeAll,
}: MoneyCardsProps & {
  recent: WalletTransaction[];
  onSeeAll: () => void;
}) {
  return (
    <div className="space-y-4">
      <MoneyCards
        summary={summary}
        activity={activity}
        period={period}
        hidden={hidden}
        onToggleHidden={onToggleHidden}
        onPeriod={onPeriod}
        onReceive={onReceive}
        onSend={onSend}
        onRequest={onRequest}
      />
      <RecentMovements recent={recent} hidden={hidden} onSeeAll={onSeeAll} index={5} />
    </div>
  );
}

export interface MoneyCardsProps {
  summary: WalletSummary;
  activity: number[];
  period: Period;
  hidden: boolean;
  onToggleHidden: () => void;
  onPeriod: (period: Period) => void;
  onReceive: () => void;
  onSend: () => void;
  onRequest: () => void;
}

/**
 * The balance card, the month's three figures and the report stack, laid out
 * the way the reference lays them out: the balance two columns wide and two
 * rows tall, the rest around it.
 */
export function MoneyCards({ summary, activity, period, hidden, onToggleHidden, onPeriod, onReceive, onSend, onRequest }: MoneyCardsProps) {
  const { t } = useI18n();
  const shown: WalletPeriod = summary[period];
  // Only this month has a month before it on the wire; the previous month's
  // cards stand without a comparison rather than with an invented one.
  const compare = period === "month" ? summary.previous_month : null;
  const vsLast = t("bank.change.vs_last_month");

  return (
    <div className="space-y-4">
      {summary.truncated ? <Alert variant="info">{t("bank.message.truncated")}</Alert> : null}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <BalanceCard
          summary={summary}
          activity={activity}
          hidden={hidden}
          onToggleHidden={onToggleHidden}
          onReceive={onReceive}
          onSend={onSend}
          onRequest={onRequest}
          className="md:col-span-2 xl:row-span-2"
        />
        <MoneyStat
          index={1}
          icon={<PiggyBank />}
          label={t("bank.stat.income")}
          amount={shown.income}
          hidden={hidden}
          change={compare ? percentChange(shown.income, compare.income) : null}
          changeLabel={vsLast}
        />
        <MoneyStat
          index={2}
          icon={<Receipt />}
          label={t("bank.stat.expenses")}
          amount={shown.expenses}
          hidden={hidden}
          change={compare ? percentChange(shown.expenses, compare.expenses) : null}
          changeLabel={vsLast}
          goodWhenUp={false}
        />
        <MoneyStat
          index={3}
          icon={<Scale />}
          label={t("bank.stat.net")}
          amount={shown.net}
          hidden={hidden}
          change={compare ? percentChange(shown.net, compare.net) : null}
          changeLabel={vsLast}
        />
        <ReportStack summary={summary} period={period} hidden={hidden} onPeriod={onPeriod} />
      </div>
    </div>
  );
}

/** The last few movements, with the way to all of them. */
export function RecentMovements({
  recent,
  hidden,
  onSeeAll,
  index,
  className,
}: {
  recent: WalletTransaction[];
  hidden: boolean;
  onSeeAll: () => void;
  index: number;
  className?: string;
}) {
  const { t } = useI18n();
  const anim = appear(index);
  return (
    <Card padding="none" className={cn(anim.className, className)} style={anim.style}>
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold text-foreground">{t("bank.recent.title")}</h2>
        <Button variant="link" size="sm" onClick={onSeeAll}>
          {t("bank.recent.see_all")}
        </Button>
      </div>
      {recent.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted">{t("bank.transactions.empty")}</p>
      ) : (
        <ul className="divide-y divide-line">
          {recent.map((tx, i) => (
            <TransactionRow key={tx.id} tx={tx} hidden={hidden} index={i} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function BalanceCard({
  summary,
  activity,
  hidden,
  onToggleHidden,
  onReceive,
  onSend,
  onRequest,
  className,
}: {
  summary: WalletSummary;
  activity: number[];
  hidden: boolean;
  onToggleHidden: () => void;
  onReceive: () => void;
  onSend: () => void;
  onRequest: () => void;
  className?: string;
}) {
  const { t } = useI18n();
  // The balance on the first of the month is today's less what the month has
  // netted so far: the change against it is the change since last month ended.
  const atMonthStart = summary.balance - summary.month.net;
  const change = percentChange(summary.balance, atMonthStart);
  const anim = appear(0);
  return (
    <Card padding="lg" className={cn("flex flex-col gap-5", anim.className, className)} style={anim.style}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <IconChip>
            <Wallet />
          </IconChip>
          <h2 className="text-sm font-medium text-foreground">{t("bank.balance.total")}</h2>
        </div>
        <span className="rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted">{summary.currency}</span>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <p className="tabular truncate text-4xl font-semibold tracking-tight text-foreground sm:text-5xl" aria-live="polite">
              {money(summary.balance, hidden, summary.currency)}
            </p>
            <IconButton
              variant="ghost"
              size="sm"
              aria-label={hidden ? t("bank.balance.show") : t("bank.balance.hide")}
              aria-pressed={hidden}
              icon={hidden ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
              onClick={onToggleHidden}
            />
          </div>
          <ChangeBadge value={hidden ? null : change} label={t("bank.change.vs_last_month")} />
          <p className="text-xs text-muted">
            {t("bank.balance.available", { amount: money(summary.available, hidden) })}
            {summary.held > 0 ? ` · ${t("bank.balance.held", { amount: money(summary.held, hidden) })}` : ""}
          </p>
        </div>
        <Sparkline values={activity} label={t("bank.balance.activity")} />
      </div>

      <div className="mt-auto grid grid-cols-3 gap-2">
        <PillAction primary icon={<ArrowDownLeft />} onClick={onReceive}>
          {t("bank.action.receive")}
        </PillAction>
        <PillAction icon={<Send />} onClick={onSend}>
          {t("bank.action.send")}
        </PillAction>
        <PillAction icon={<HandCoins />} onClick={onRequest}>
          {t("bank.action.request")}
        </PillAction>
      </div>
    </Card>
  );
}

/**
 * Fourteen days of activity as bars. The last bar is today and is drawn in
 * the accent; the rest in its soft tint, taller for a busier day.
 */
function Sparkline({ values, label }: { values: number[]; label: string }) {
  const max = Math.max(...values, 0);
  return (
    <div role="img" aria-label={label} className="flex h-16 items-end gap-1">
      {values.map((value, i) => {
        const height = max > 0 ? Math.max(8, Math.round((value / max) * 100)) : 8;
        const last = i === values.length - 1;
        return (
          <span
            key={i}
            className={cn("motion-bar w-2 rounded-sm", last ? "bg-accent" : value > 0 ? "bg-accent/40" : "bg-surface-2")}
            style={{ height: `${height}%`, ["--motion-index" as string]: i }}
          />
        );
      })}
    </div>
  );
}

function MoneyStat({
  index,
  icon,
  label,
  amount,
  hidden,
  change,
  changeLabel,
  goodWhenUp,
}: {
  index: number;
  icon: ReactNode;
  label: string;
  amount: number;
  hidden: boolean;
  change: number | null;
  changeLabel: string;
  goodWhenUp?: boolean;
}) {
  return (
    <StatCard
      index={index}
      icon={icon}
      label={label}
      value={money(amount, hidden)}
      footer={<ChangeBadge value={hidden ? null : change} label={changeLabel} goodWhenUp={goodWhenUp} />}
    />
  );
}

/**
 * The monthly reports as a fanned stack of cards on the accent: this month in
 * front, the last behind it. Choosing a card makes it the period every figure
 * on the tab is for, and brings it to the front.
 */
function ReportStack({
  summary,
  period,
  hidden,
  onPeriod,
}: {
  summary: WalletSummary;
  period: Period;
  hidden: boolean;
  onPeriod: (period: Period) => void;
}) {
  const { t, locale } = useI18n();
  const start = new Date(summary.month_start);
  const previousStart = new Date(start);
  previousStart.setMonth(previousStart.getMonth() - 1);
  // Mongolian names a month by its number ("10-р сар"), and browsers' ICU
  // data for `mn` is patchy enough to print "October" instead; the other
  // locales take the browser's month name.
  const monthName = (date: Date) => {
    if (Number.isNaN(date.getTime())) return "";
    const year = date.toLocaleDateString("en-GB", { year: "numeric", timeZone: "Asia/Ulaanbaatar" });
    const month =
      locale === "mn"
        ? date.toLocaleDateString("en-GB", { month: "numeric", timeZone: "Asia/Ulaanbaatar" })
        : date.toLocaleDateString(locale, { month: "long", timeZone: "Asia/Ulaanbaatar" });
    return t("bank.report.month", { year, month });
  };

  // Back to front: the chosen period is drawn last, so it lies on top.
  const cards: { key: Period; title: string; figures: WalletPeriod }[] = [
    { key: "previous_month" as const, title: monthName(previousStart), figures: summary.previous_month },
    { key: "month" as const, title: monthName(start), figures: summary.month },
  ].sort((a, b) => (a.key === period ? 1 : 0) - (b.key === period ? 1 : 0));

  const anim = appear(4);
  return (
    <section
      className={cn("relative flex min-h-56 flex-col overflow-hidden rounded-xl bg-accent p-5 text-on-accent", anim.className)}
      style={anim.style}
      aria-labelledby="wallet-reports"
    >
      <div className="flex items-center gap-2">
        <FileText className="size-4" aria-hidden />
        <h3 id="wallet-reports" className="text-sm font-semibold text-on-accent">
          {t("bank.report.title")}
        </h3>
      </div>
      <p className="mt-1 text-xs opacity-80">{t("bank.report.hint")}</p>
      <div className="fan relative mt-4 flex-1">
        {cards.map((card, i) => (
          <button
            key={card.key}
            type="button"
            onClick={() => onPeriod(card.key)}
            aria-pressed={card.key === period}
            className="fan-card motion-press absolute bottom-0 left-0 w-[72%] rounded-lg border border-line bg-surface p-3 text-start text-foreground shadow-md focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ ["--fan-i" as string]: i }}
          >
            <span className="block text-xs font-medium text-muted">{card.title}</span>
            <span className="tabular mt-1 block text-lg font-semibold">{money(card.figures.net, hidden)}</span>
            <span className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <ArrowDownLeft className="size-3 text-success" aria-hidden />
                {money(card.figures.income, hidden)}
              </span>
              <span className="inline-flex items-center gap-1">
                <ArrowUpRight className="size-3 text-danger" aria-hidden />
                {money(card.figures.expenses, hidden)}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
