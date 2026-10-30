"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@gerege-systems/ui";
import { Download, FileSpreadsheet } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { miniappPaymentsApi, type Statement, type StatementQuery, type SubMerchantOption } from "@/features/miniapp/api/miniapp-payments";
import { lastDays, type DateRange } from "../analytics";
import { appearing } from "../parts";
import { STATEMENT_TONE } from "./model";
import { AppPicker, Moment, Money, PaymentsState, RangeFields, describePaymentError, saveFile } from "./parts";
import type { ConsoleContext } from "./payments-console";

/** Rows drawn on screen; the CSV carries all of them. */
const SHOWN = 500;
/** "Every stream" and "the app's own" in the stream picker. */
const ALL = "__all";
const OWN = "__own";

/**
 * An app's money, one row per movement (§4.1 «Тайлан», §5.4): captures,
 * refunds, fees, settlements paid out and what was carried, each with the
 * stream's balance after it — what an accountant reconciles the payout
 * account against. Read on screen, downloaded as CSV (UTF-8 with a BOM, for
 * Excel). miniapp.finance; the console does not ask without it.
 */
export function Statements({ environment, apps }: ConsoleContext) {
  const { t } = useI18n();
  const [appId, setAppId] = useState(apps[0]?.id ?? "");
  const [stream, setStream] = useState(ALL);
  const [range, setRange] = useState<DateRange>(() => lastDays());
  const [subs, setSubs] = useState<SubMerchantOption[]>([]);
  const [data, setData] = useState<Statement | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const request = useRef(0);

  const query = useCallback(
    (): StatementQuery => ({
      app_id: appId,
      from: range.from,
      to: range.to,
      environment,
      sub_merchant_id: stream === ALL ? undefined : stream === OWN ? "" : stream,
    }),
    [appId, range, environment, stream],
  );

  const load = useCallback(async () => {
    if (!appId) return;
    const id = ++request.current;
    setLoading(true);
    try {
      const answer = await miniappPaymentsApi.statement(query());
      if (id !== request.current) return;
      setData(answer);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [appId, query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    let alive = true;
    setSubs([]);
    setStream(ALL);
    if (!appId) return;
    miniappPaymentsApi.subMerchants(appId).then(
      (answer) => alive && setSubs(answer.data || []),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [appId]);

  async function exportCSV() {
    setExporting(true);
    try {
      const file = await miniappPaymentsApi.statementCsv(query());
      saveFile(file.blob, file.filename);
    } catch (err) {
      toast({ variant: "danger", title: describePaymentError(err, t) });
    } finally {
      setExporting(false);
    }
  }

  if (apps.length === 0) {
    return (
      <EmptyState
        className="rounded-xl border border-line bg-surface py-16"
        icon={<FileSpreadsheet />}
        title={t("miniapp.payments.statements.no_apps")}
      />
    );
  }

  const subName = new Map(subs.map((sub) => [sub.id, sub.display_name || sub.code]));
  const streamName = (id: string | null) => (id ? (subName.get(id) ?? id) : t("miniapp.payments.statements.own_stream"));

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-60">
            <AppPicker apps={apps} value={appId} onChange={setAppId} allowAll={false} />
          </div>
          {subs.length > 0 ? (
            <div className="w-60 space-y-1.5">
              <p className="text-sm font-medium text-foreground">{t("miniapp.payments.statements.stream")}</p>
              <Select value={stream} onValueChange={setStream}>
                <SelectTrigger aria-label={t("miniapp.payments.statements.stream")} />
                <SelectContent>
                  <SelectItem value={ALL}>{t("miniapp.payments.statements.all_streams")}</SelectItem>
                  <SelectItem value={OWN}>{t("miniapp.payments.statements.own_stream")}</SelectItem>
                  {subs.map((sub) => (
                    <SelectItem key={sub.id} value={sub.id}>
                      {sub.display_name || sub.code}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          <div className="ms-auto">
            <Button
              variant="outline"
              leadingIcon={<Download aria-hidden />}
              loading={exporting}
              disabled={!appId}
              onClick={() => void exportCSV()}
            >
              {t("miniapp.payments.statements.download_csv")}
            </Button>
          </div>
        </div>
        <RangeFields range={range} onRange={setRange} />
        <p className="text-xs text-muted">{t("miniapp.payments.statements.note")}</p>
      </Card>

      {error && !data ? (
        <PaymentsState error={error} onRetry={() => void load()} />
      ) : !data ? (
        <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
          <Skeleton variant="card" className="h-24" />
          <Skeleton variant="card" className="h-64" />
        </div>
      ) : (
        <>
          {error ? <Alert variant="danger">{describePaymentError(error, t)}</Alert> : null}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5" aria-busy={loading}>
            {(
              [
                ["captured", data.totals.captured],
                ["refunded", -data.totals.refunded],
                ["fees", -data.totals.fees],
                ["settlement_paid", -data.totals.settlement_paid],
                ["net", data.totals.net],
              ] as const
            ).map(([key, amount], i) => (
              <Card key={key} padding="md" {...appearing(i + 1)}>
                <p className="text-xs text-muted">{t(`miniapp.payments.statements.total_${key}`)}</p>
                <Money amount={amount} className="mt-1 block text-lg font-semibold text-foreground" />
              </Card>
            ))}
          </div>

          <Card padding="none" {...appearing(2)}>
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">{t("miniapp.payments.statements.streams")}</h2>
            </div>
            <Table containerClassName="rounded-none border-0">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("miniapp.payments.statements.stream")}</TableHead>
                  <TableHead align="right">{t("miniapp.payments.statements.opening")}</TableHead>
                  <TableHead align="right">{t("miniapp.payments.statements.closing")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.streams.map((s) => (
                  <TableRow key={s.sub_merchant ?? "own"}>
                    <TableCell>{streamName(s.sub_merchant)}</TableCell>
                    <TableCell align="right">
                      <Money amount={s.opening_balance} />
                    </TableCell>
                    <TableCell align="right">
                      <Money amount={s.closing_balance} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <Card padding="none" {...appearing(3)}>
            <div className="border-b border-line px-4 py-3">
              <h2 className="text-sm font-semibold text-foreground">{t("miniapp.payments.statements.lines")}</h2>
              <p className="text-xs text-muted">{t("miniapp.payments.statements.lines_hint", { count: data.data.length })}</p>
            </div>
            {data.data.length === 0 ? (
              <EmptyState className="py-12" icon={<FileSpreadsheet />} title={t("miniapp.payments.statements.empty")} />
            ) : (
              <Table containerClassName="rounded-none border-0">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("miniapp.payments.statements.col_at")}</TableHead>
                    <TableHead>{t("miniapp.payments.statements.col_type")}</TableHead>
                    <TableHead>{t("miniapp.payments.statements.col_object")}</TableHead>
                    <TableHead align="right">{t("miniapp.payments.statements.col_gross")}</TableHead>
                    <TableHead align="right">{t("miniapp.payments.statements.col_fee")}</TableHead>
                    <TableHead align="right">{t("miniapp.payments.statements.col_net")}</TableHead>
                    <TableHead align="right">{t("miniapp.payments.statements.col_balance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.data.slice(0, SHOWN).map((line, i) => (
                    <TableRow key={`${line.type}-${line.payment_intent ?? ""}-${line.refund ?? ""}-${line.settlement ?? ""}-${i}`}>
                      <TableCell>
                        <Moment at={line.at} className="text-xs" />
                      </TableCell>
                      <TableCell>
                        <Badge variant="subtle" tone={STATEMENT_TONE[line.type] ?? "neutral"}>
                          {t(`miniapp.payments.statement_type.${line.type}`)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="block font-mono text-xs text-foreground">
                          {line.refund || line.payment_intent || line.settlement || "—"}
                        </span>
                        {line.reference ? <span className="block max-w-48 truncate text-xs text-muted">{line.reference}</span> : null}
                        {line.sub_merchant ? <span className="block text-xs text-muted">{streamName(line.sub_merchant)}</span> : null}
                      </TableCell>
                      <TableCell align="right">
                        {line.gross ? <Money amount={line.gross} /> : <span className="text-muted">—</span>}
                      </TableCell>
                      <TableCell align="right">{line.fee ? <Money amount={line.fee} /> : <span className="text-muted">—</span>}</TableCell>
                      <TableCell align="right">
                        <Money amount={line.net} className="font-medium" />
                      </TableCell>
                      <TableCell align="right">
                        <Money amount={line.balance_after} className="text-muted" />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {data.data.length > SHOWN ? (
              <p className="border-t border-line px-4 py-3 text-xs text-muted">
                {t("miniapp.payments.statements.truncated", { shown: SHOWN, count: data.data.length })}
              </p>
            ) : null}
          </Card>
        </>
      )}
    </div>
  );
}
