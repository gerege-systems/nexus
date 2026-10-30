"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import {
  Button,
  Card,
  DEFAULT_CHART_COLORS,
  Input,
  LineChart,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
} from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { formatMoney, formatNumber } from "@/shared/datetime";
import type { Environment } from "@/features/miniapp/api/miniapp";
import type { Stats } from "@/features/miniapp/api/miniapp-console";
import {
  RANGE_PRESETS,
  dailySeries,
  lastDays,
  netAmount,
  paymentsCreated,
  paymentsPaid,
  presetOf,
  rangeError,
  type DateRange,
} from "../analytics";
import { appearing } from "../parts";

/**
 * The range and environment every analytics screen is asked for. A preset is
 * the last N Ulaanbaatar days, today included; the two date fields are any
 * range the module accepts (≤ 366 days). A date being typed is held here and
 * only handed up once the range is one the module would answer.
 */
export function AnalyticsControls({
  range,
  environment,
  onRange,
  onEnvironment,
}: {
  range: DateRange;
  environment: Environment;
  onRange: (range: DateRange) => void;
  onEnvironment: (environment: Environment) => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<DateRange>(range);
  const [seen, setSeen] = useState(range);
  // A preset picked above replaces what was typed below.
  if (range !== seen) {
    setSeen(range);
    setDraft(range);
  }
  const preset = presetOf(range);
  const problem = rangeError(draft);

  function edit(patch: Partial<DateRange>) {
    const next = { ...draft, ...patch };
    setDraft(next);
    if (!rangeError(next)) onRange(next);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("miniapp.analytics.period")}</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("miniapp.analytics.period")}>
          {RANGE_PRESETS.map((days) => (
            <Button
              key={days}
              size="sm"
              variant={preset === days ? "secondary" : "outline"}
              aria-pressed={preset === days}
              onClick={() => onRange(lastDays(days))}
            >
              {t("miniapp.analytics.last_days", { days })}
            </Button>
          ))}
        </div>
      </div>
      <Input
        label={t("miniapp.analytics.from")}
        type="date"
        size="sm"
        value={draft.from}
        max={draft.to}
        onChange={(event) => edit({ from: event.target.value })}
        className="w-40"
      />
      <Input
        label={t("miniapp.analytics.to")}
        type="date"
        size="sm"
        value={draft.to}
        min={draft.from}
        error={problem ? t(problem) : undefined}
        onChange={(event) => edit({ to: event.target.value })}
        className="w-40"
      />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("miniapp.analytics.environment")}</p>
        <Tabs value={environment} onValueChange={(value) => onEnvironment(value as Environment)}>
          <TabsList variant="pills" aria-label={t("miniapp.analytics.environment")}>
            <TabsTrigger value="live" className="motion-press">
              {t("miniapp.environment.live")}
            </TabsTrigger>
            <TabsTrigger value="test" className="motion-press">
              {t("miniapp.environment.test")}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
}

/** The range's totals as tiles. `summed`: the organisation's view, where persons are counted per app. */
export function StatTiles({ totals, summed }: { totals: Stats; summed?: boolean }) {
  const { t } = useI18n();
  const tiles: { key: string; label: string; value: string; hint?: string }[] = [
    { key: "launches", label: t("miniapp.analytics.launches"), value: formatNumber(totals.launches) },
    {
      key: "persons",
      label: t("miniapp.analytics.unique_persons"),
      value: formatNumber(totals.unique_persons),
      hint: summed ? t("miniapp.analytics.persons_summed") : undefined,
    },
    {
      key: "consents",
      label: t("miniapp.analytics.consents"),
      value: `+${formatNumber(totals.consents_granted)} / −${formatNumber(totals.consents_revoked)}`,
    },
    {
      key: "payments",
      label: t("miniapp.analytics.payments_paid"),
      value: formatNumber(paymentsPaid(totals)),
      hint: t("miniapp.analytics.payments_created", { count: formatNumber(paymentsCreated(totals)) }),
    },
    {
      key: "amount",
      label: t("miniapp.analytics.captured"),
      value: formatMoney(totals.captured_amount),
      hint: totals.refunded_amount
        ? t("miniapp.analytics.net", { refunded: formatMoney(totals.refunded_amount), net: formatMoney(netAmount(totals)) })
        : undefined,
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
      {tiles.map((tile, i) => (
        <Card key={tile.key} padding="md" {...appearing(i, "space-y-1")}>
          <dt className="text-xs text-muted">{tile.label}</dt>
          <dd className="tabular text-xl font-semibold text-foreground">{tile.value}</dd>
          {tile.hint ? <dd className="text-xs text-muted">{tile.hint}</dd> : null}
        </Card>
      ))}
    </dl>
  );
}

/** Launches, unique persons and paid payments per day, drawn by the design system's own chart. */
export function DailyChart({ days }: { days: readonly Stats[] }) {
  const { t } = useI18n();
  const series = dailySeries(days);
  const names = [t("miniapp.analytics.launches"), t("miniapp.analytics.unique_persons"), t("miniapp.analytics.payments_paid")];
  return (
    <div className="space-y-3">
      <LineChart
        height={220}
        caption={t("miniapp.analytics.chart_title")}
        showTableToggle
        series={[
          { name: names[0], data: series.launches },
          { name: names[1], data: series.persons },
          { name: names[2], data: series.paid },
        ]}
        labels={{
          summary: ({ name, count, min, max }) => t("miniapp.analytics.chart_summary", { name, count, min, max }),
          point: (name, x, y) => `${name ?? ""} ${x}: ${formatNumber(y)}`,
          series: (name, count) => t("miniapp.analytics.chart_series", { name, count }),
        }}
      />
      {/* The chart draws no legend of its own; the colours are its defaults, in series order. */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-hidden>
        {names.map((name, i) => (
          <li key={name} className="flex items-center gap-1.5">
            <span
              className="inline-block h-0.5 w-4 rounded-full"
              style={{ background: DEFAULT_CHART_COLORS[i % DEFAULT_CHART_COLORS.length] }}
            />
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Every day of the range, newest first, as numbers. */
export function DailyTable({ days }: { days: readonly Stats[] }) {
  const { t } = useI18n();
  const rows = [...days].reverse();
  return (
    <Table containerClassName="rounded-none border-0">
      <TableHeader>
        <TableRow>
          <TableHead>{t("miniapp.analytics.date")}</TableHead>
          <TableHead className="text-end">{t("miniapp.analytics.launches")}</TableHead>
          <TableHead className="text-end">{t("miniapp.analytics.unique_persons")}</TableHead>
          <TableHead className="text-end">{t("miniapp.analytics.consents")}</TableHead>
          <TableHead className="text-end">{t("miniapp.analytics.payments_paid")}</TableHead>
          <TableHead className="text-end">{t("miniapp.analytics.captured")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((day) => (
          <TableRow key={day.date}>
            <TableCell className="whitespace-nowrap font-mono text-xs">{day.date}</TableCell>
            <TableCell className="tabular text-end">{formatNumber(day.launches)}</TableCell>
            <TableCell className="tabular text-end">{formatNumber(day.unique_persons)}</TableCell>
            <TableCell className="tabular whitespace-nowrap text-end">
              +{day.consents_granted} / −{day.consents_revoked}
            </TableCell>
            <TableCell className="tabular text-end">
              {formatNumber(paymentsPaid(day))}
              <span className="text-muted"> / {formatNumber(paymentsCreated(day))}</span>
            </TableCell>
            <TableCell className="tabular whitespace-nowrap text-end">{formatMoney(day.captured_amount)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
