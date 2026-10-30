"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@gerege-systems/ui";
import { ArrowUpRight, Download, FileSpreadsheet, Landmark, ReceiptText } from "lucide-react";
import type { DictionaryKey } from "@/shared/i18n";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { formatMoney } from "@/shared/datetime";
import { kindOf, type DevApp } from "@/features/miniapp/api/miniapp";
import {
  SETTLEMENT_STATUSES,
  bpsPercent,
  miniappTerminalsApi,
  settlementsCsv,
  type PaymentRule,
  type PaymentRuleAnswer,
  type Settlement,
  type SettlementDetail,
  type SettlementStatus,
  type SubMerchant,
} from "@/features/miniapp/api/miniapp-terminals";
import { StackedSheet, appear } from "@/shared/motion";
import { IconChip, appearing } from "../parts";
import { saveText } from "../sheets";
import { Moment, Money } from "../payments/parts";
import { PAYMENTS_PATH, PERM_FINANCE, sectionPath } from "../payments/model";
import { RegistryState, describeRegistryError } from "./terminals-tab";

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

const PAGE = 20;

export const SETTLEMENT_TONE: Record<SettlementStatus, "success" | "warning" | "danger" | "neutral"> = {
  pending: "warning",
  paid: "success",
  failed: "danger",
  void: "neutral",
};

/** A rule's fee in words: "1.5% + 100₮, at least 50₮, at most 5 000₮" — or "no fee". */
export function feeText(rule: Pick<PaymentRule, "fee_bps" | "fee_fixed" | "fee_min" | "fee_max">, t: Translate): string {
  const parts: string[] = [];
  if (rule.fee_bps > 0) parts.push(`${bpsPercent(rule.fee_bps)}%`);
  if (rule.fee_fixed > 0) parts.push(formatMoney(rule.fee_fixed));
  if (parts.length === 0) return t("miniapp.settlements.fee_none");
  let text = parts.join(" + ");
  if (rule.fee_min !== null && rule.fee_min > 0) text += `, ${t("miniapp.settlements.fee_min", { amount: formatMoney(rule.fee_min) })}`;
  if (rule.fee_max !== null) text += `, ${t("miniapp.settlements.fee_max", { amount: formatMoney(rule.fee_max) })}`;
  return text;
}

/** When a rule pays out, in words: "weekdays at 10:00, T+1". */
export function scheduleText(rule: Pick<PaymentRule, "schedule" | "settle_time" | "delay_days">, t: Translate): string {
  if (rule.schedule === "manual") return t("miniapp.settlements.schedule.manual");
  const weekly = /^weekly:(mon|tue|wed|thu|fri|sat|sun)$/.exec(rule.schedule);
  const when = weekly
    ? t("miniapp.settlements.schedule.weekly", { day: t(`miniapp.settlements.day.${weekly[1]}`) })
    : t(rule.schedule === "daily" ? "miniapp.settlements.schedule.daily" : "miniapp.settlements.schedule.weekdays");
  return t("miniapp.settlements.schedule.at", { when, time: rule.settle_time, delay: rule.delay_days });
}

/**
 * An app's settlements (docs/developer-platform.md §4.1 «Тооцоо»): the
 * operator's terms — the fee and the schedule, read only, for the operator
 * sets them — and every settlement run, newest first: what was captured,
 * refunded, charged and paid out, to which account, for the app or one of its
 * sub-merchants. A run opens to the payments it carried.
 *
 * Settlements are live only — nothing in test is ever settled. While they are
 * off for an app, every capture goes straight to its payout account and there
 * is nothing to list. The money line by line is the statement, one screen
 * over (miniapp.finance).
 */
export function SettlementsTab({ app, manage }: { app: DevApp; manage: boolean }) {
  void manage; // read-only: settling, retrying and voiding are the operator's
  const { t } = useI18n();
  const { can } = useAccess();
  const merchant = kindOf(app) === "merchant";
  const [rule, setRule] = useState<PaymentRuleAnswer | null>(null);
  const [items, setItems] = useState<Settlement[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [status, setStatus] = useState<SettlementStatus | "">("");
  const [subs, setSubs] = useState<SubMerchant[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [listError, setListError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<Settlement | null>(null);
  const request = useRef(0);

  const ruleRequest = useRef(0);
  const loadRule = useCallback(async () => {
    const id = ++ruleRequest.current;
    try {
      const answer = await miniappTerminalsApi.paymentRule(app.id);
      if (id !== ruleRequest.current) return;
      setRule(answer);
      setError(null);
    } catch (err) {
      if (id === ruleRequest.current) setError(err);
    }
  }, [app.id]);

  useEffect(() => {
    void loadRule();
  }, [loadRule]);

  useEffect(() => {
    let alive = true;
    if (merchant) {
      miniappTerminalsApi.subMerchants(app.id).then(
        (answer) => alive && setSubs(answer.data || []),
        () => undefined,
      );
    }
    return () => {
      alive = false;
    };
  }, [app.id, merchant]);

  const load = useCallback(
    async (cursor?: string) => {
      const id = ++request.current;
      try {
        const page = await miniappTerminalsApi.settlements(app.id, { status: status || undefined, cursor, limit: PAGE });
        if (id !== request.current) return;
        setItems((current) => (cursor ? [...(current || []), ...(page.items || [])] : page.items || []));
        setNext(page.has_more ? page.next_cursor : null);
        setListError(null);
      } catch (err) {
        if (id === request.current) setListError(err);
      }
    },
    [app.id, status],
  );

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  const names = useMemo(() => new Map(subs.map((sub) => [sub.id, sub.display_name])), [subs]);
  const subName = useCallback((id: string | null) => (id ? (names.get(id) ?? id) : t("miniapp.settlements.own_stream")), [names, t]);

  async function more() {
    if (!next) return;
    setLoadingMore(true);
    await load(next);
    setLoadingMore(false);
  }

  const failure = error ?? (items === null ? listError : null);
  if (failure && !rule)
    return (
      <RegistryState
        error={failure}
        onRetry={() => {
          void loadRule();
          void load();
        }}
      />
    );

  const finance = can(PERM_FINANCE);

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <Landmark />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.settlements.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.settlements.subtitle")}</p>
          </div>
        </div>
        {!rule ? (
          <Skeleton className="h-24 w-full" />
        ) : (
          <>
            {rule.settlements_enabled ? (
              <p className="text-xs text-muted">
                {t("miniapp.settlements.enabled_since")} <Moment at={rule.settlement_since} />
              </p>
            ) : (
              <Alert variant="info" title={t("miniapp.settlements.off_title")}>
                {t("miniapp.settlements.off_body")}
              </Alert>
            )}
            <RuleCard rule={rule.current ?? rule.default} isDefault={!rule.current} />
            {rule.upcoming.length > 0 ? (
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-muted">{t("miniapp.settlements.upcoming")}</h3>
                {rule.upcoming.map((next) => (
                  <RuleCard key={next.id} rule={next} upcoming />
                ))}
              </div>
            ) : null}
            <p className="text-xs text-muted">{t("miniapp.settlements.operator_sets")}</p>
          </>
        )}
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link href={PAYMENTS_PATH}>
              <ReceiptText className="size-4" aria-hidden />
              {t("miniapp.settlements.open_payments")}
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link href={sectionPath("statements")}>
              <FileSpreadsheet className="size-4" aria-hidden />
              {t("miniapp.settlements.open_statements")}
            </Link>
          </Button>
          {!finance ? <p className="self-center text-xs text-muted">{t("miniapp.settlements.statements_need_finance")}</p> : null}
        </div>
      </Card>

      <Card padding="none" {...appearing(1)}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
          <div
            className="inline-flex flex-wrap gap-1 rounded-lg bg-background-muted p-1"
            role="group"
            aria-label={t("miniapp.settlements.filter")}
          >
            {(["", ...SETTLEMENT_STATUSES] as const).map((value) => (
              <Button
                key={value || "all"}
                size="sm"
                variant={status === value ? "secondary" : "ghost"}
                aria-pressed={status === value}
                onClick={() => setStatus(value)}
              >
                {value ? t(`miniapp.settlements.status.${value}`) : t("miniapp.settlements.all")}
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            className="ms-auto"
            leadingIcon={<Download aria-hidden />}
            disabled={!items || items.length === 0}
            onClick={() => items && saveText(`settlements-${app.slug}.csv`, settlementsCsv(items, subName))}
          >
            {t("miniapp.settlements.export_csv")}
          </Button>
        </div>
        {!items ? (
          listError ? (
            <div className="p-4">
              <Alert variant="danger">{describeRegistryError(listError, t)}</Alert>
            </div>
          ) : (
            <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-10 w-full" />
              ))}
            </div>
          )
        ) : items.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<Landmark />}
            title={status ? t("miniapp.settlements.empty_filtered") : t("miniapp.settlements.empty")}
            description={rule && !rule.settlements_enabled ? t("miniapp.settlements.empty_off") : t("miniapp.settlements.empty_body")}
          />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{t("miniapp.settlements.col.created")}</TableHead>
                {merchant ? <TableHead>{t("miniapp.settlements.col.stream")}</TableHead> : null}
                <TableHead align="right">{t("miniapp.settlements.col.gross")}</TableHead>
                <TableHead align="right">{t("miniapp.settlements.col.refunds")}</TableHead>
                <TableHead align="right">{t("miniapp.settlements.col.fee")}</TableHead>
                <TableHead align="right">{t("miniapp.settlements.col.paid")}</TableHead>
                <TableHead>{t("miniapp.settlements.col.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((st, i) => {
                const anim = appear(i % 20);
                return (
                  <TableRow key={st.id} className={anim.className} style={anim.style}>
                    <TableCell>
                      <button
                        type="button"
                        className="block text-start hover:underline focus-visible:underline"
                        onClick={() => setOpen(st)}
                        aria-label={t("miniapp.settlements.open_for", { id: st.id })}
                      >
                        <Moment at={st.created_at} className="text-xs" />
                        <span className="block font-mono text-[11px] text-muted">{st.id}</span>
                      </button>
                    </TableCell>
                    {merchant ? <TableCell className="text-sm">{subName(st.sub_merchant)}</TableCell> : null}
                    <TableCell align="right">
                      <Money amount={st.gross} />
                    </TableCell>
                    <TableCell align="right">
                      {st.refunds > 0 ? <Money amount={st.refunds} className="text-muted" /> : <span className="text-muted">—</span>}
                    </TableCell>
                    <TableCell align="right">
                      {st.fee > 0 ? <Money amount={st.fee} className="text-muted" /> : <span className="text-muted">—</span>}
                    </TableCell>
                    <TableCell align="right">
                      <Money amount={st.paid} className="font-medium" />
                    </TableCell>
                    <TableCell>
                      <Badge variant="subtle" tone={SETTLEMENT_TONE[st.status] ?? "neutral"} dot>
                        {t(`miniapp.settlements.status.${st.status}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {listError && items ? (
          <div className="px-4 pb-3">
            <Alert variant="danger">{describeRegistryError(listError, t)}</Alert>
          </div>
        ) : null}
        {items && next ? (
          <div className="border-t border-line p-3 text-center">
            <Button variant="ghost" size="sm" loading={loadingMore} onClick={() => void more()}>
              {t("miniapp.action.load_more")}
            </Button>
          </div>
        ) : null}
      </Card>

      <SettlementSheet app={app} settlement={open} subName={subName} onClose={() => setOpen(null)} />
    </div>
  );
}

function RuleCard({ rule, isDefault, upcoming }: { rule: PaymentRule; isDefault?: boolean; upcoming?: boolean }) {
  const { t } = useI18n();
  return (
    <dl className="divide-y divide-line rounded-lg border border-line text-sm">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2">
        <dt className="sr-only">{t("miniapp.settlements.rule")}</dt>
        <dd className="flex flex-wrap items-center gap-2">
          {isDefault ? (
            <Badge variant="outline">{t("miniapp.settlements.rule_default")}</Badge>
          ) : upcoming ? (
            <Badge variant="subtle" tone="info">
              {t("miniapp.settlements.rule_from")} <Moment at={rule.effective_from} />
            </Badge>
          ) : (
            <Badge variant="subtle" tone="success">
              {t("miniapp.settlements.rule_current", { version: rule.version })}
            </Badge>
          )}
        </dd>
      </div>
      <Line label={t("miniapp.settlements.fee")}>{feeText(rule, t)}</Line>
      <Line label={t("miniapp.settlements.refund_fee")}>
        {rule.refund_fee ? t("miniapp.settlements.refund_fee_kept") : t("miniapp.settlements.refund_fee_returned")}
      </Line>
      <Line label={t("miniapp.settlements.schedule")}>
        {scheduleText(rule, t)} <span className="text-xs text-muted">({rule.timezone})</span>
      </Line>
    </dl>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2">
      <dt className="shrink-0 text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-end text-foreground">{children}</dd>
    </div>
  );
}

/** One run: its numbers, where the money went, and the payments and refunds it carried (each opens on the payments screen). */
function SettlementSheet({
  app,
  settlement,
  subName,
  onClose,
}: {
  app: DevApp;
  settlement: Settlement | null;
  subName: (id: string | null) => string;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const [detail, setDetail] = useState<SettlementDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const sid = settlement?.id;

  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError(null);
    if (!sid) return;
    miniappTerminalsApi.settlement(app.id, sid).then(
      (answer) => alive && setDetail(answer),
      (err) => alive && setError(err),
    );
    return () => {
      alive = false;
    };
  }, [app.id, sid]);

  const st = detail ?? settlement;
  const payment = (pi: string) => `${PAYMENTS_PATH}?env=live&pi=${encodeURIComponent(pi)}`;

  return (
    <StackedSheet
      open={!!settlement}
      onOpenChange={(next) => !next && onClose()}
      title={t("miniapp.settlements.detail_title")}
      description={settlement?.id}
    >
      {st ? (
        <>
          <dl className="divide-y divide-line rounded-lg border border-line text-sm">
            <Line label={t("miniapp.settlements.col.status")}>
              <Badge variant="subtle" tone={SETTLEMENT_TONE[st.status] ?? "neutral"} dot>
                {t(`miniapp.settlements.status.${st.status}`)}
              </Badge>
            </Line>
            {st.failure_code ? (
              <Line label={t("miniapp.settlements.failure")}>{t(`miniapp.settlements.failure_code.${st.failure_code}`)}</Line>
            ) : null}
            <Line label={t("miniapp.settlements.col.stream")}>{subName(st.sub_merchant)}</Line>
            <Line label={t("miniapp.settlements.cutoff")}>
              <Moment at={st.cutoff} />
            </Line>
            <Line label={t("miniapp.settlements.paid_at")}>
              <Moment at={st.paid_at} />
            </Line>
            <Line label={t("miniapp.settlements.destination")}>
              {st.destination_masked ? <code className="font-mono text-xs">{st.destination_masked}</code> : "—"}
            </Line>
            <Line label={t("miniapp.settlements.intent_count")}>
              <span className="tabular">{st.intent_count}</span>
            </Line>
            <Line label={t("miniapp.settlements.col.gross")}>
              <Money amount={st.gross} />
            </Line>
            <Line label={t("miniapp.settlements.col.refunds")}>
              <Money amount={st.refunds} />
              {st.refund_count > 0 ? <span className="ms-1 text-xs text-muted">({st.refund_count})</span> : null}
            </Line>
            <Line label={t("miniapp.settlements.col.fee")}>
              <Money amount={st.fee} />
            </Line>
            {st.fee_carried_in || st.fee_carried_out ? (
              <Line label={t("miniapp.settlements.fee_carried")}>
                <Money amount={st.fee_carried_in - st.fee_carried_out} signed />
              </Line>
            ) : null}
            {st.recovered ? (
              <Line label={t("miniapp.settlements.recovered")}>
                <Money amount={st.recovered} signed />
              </Line>
            ) : null}
            <Line label={t("miniapp.settlements.net")}>
              <Money amount={st.net} />
            </Line>
            <Line label={t("miniapp.settlements.col.paid")}>
              <Money amount={st.paid} className="font-semibold" />
            </Line>
          </dl>
          {error ? (
            <Alert variant="danger" live>
              {describeRegistryError(error, t)}
            </Alert>
          ) : !detail ? (
            <Skeleton className="h-24 w-full" />
          ) : (
            <>
              <section className="space-y-2">
                <h3 className="text-sm font-medium text-foreground">
                  {t("miniapp.settlements.payments", { count: detail.intents.length })}
                </h3>
                {detail.intents.length === 0 ? (
                  <p className="text-xs text-muted">—</p>
                ) : (
                  <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                    {detail.intents.map((pi) => (
                      <li key={pi.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
                        <Link
                          href={payment(pi.id)}
                          className="inline-flex min-w-0 flex-1 items-center gap-1 font-mono text-foreground hover:underline"
                        >
                          <span className="truncate">{pi.id}</span>
                          <ArrowUpRight className="size-3 shrink-0" aria-hidden />
                        </Link>
                        {pi.reference ? <span className="max-w-32 truncate text-muted">{pi.reference}</span> : null}
                        <Money amount={pi.amount} />
                        {pi.fee ? <span className="text-muted">−{formatMoney(pi.fee)}</span> : null}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              {detail.refund_items.length > 0 ? (
                <section className="space-y-2">
                  <h3 className="text-sm font-medium text-foreground">
                    {t("miniapp.settlements.refund_items", { count: detail.refund_items.length })}
                  </h3>
                  <ul className="max-h-60 divide-y divide-line overflow-y-auto rounded-lg border border-line">
                    {detail.refund_items.map((rf) => (
                      <li key={rf.id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-xs">
                        <Link href={payment(rf.intent_id)} className="min-w-0 flex-1 truncate font-mono text-foreground hover:underline">
                          {rf.intent_id}
                        </Link>
                        <Money amount={-rf.amount} />
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
              {detail.truncated ? <Alert variant="info">{t("miniapp.settlements.truncated")}</Alert> : null}
            </>
          )}
        </>
      ) : null}
    </StackedSheet>
  );
}
