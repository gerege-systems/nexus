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
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  toast,
} from "@gerege-systems/ui";
import { ArrowDownLeft, ArrowUpRight, ShieldAlert, ShieldCheck } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { describeError } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { bankApi, type AMLFlag } from "@/features/bank/api";
import { PageHeader } from "@/shell/page-header";
import { appear, useSheetHost, useTabDirection } from "@/shared/motion";
import { groupAccountNumber, money } from "../format";
import { OfficeState } from "./office-state";
import { ReasonSheet } from "./reason-sheet";

const FILTERS = ["open", "reviewed", "all"] as const;
type Filter = (typeof FILTERS)[number];

/**
 * Movements the ledger's AML rules flagged, open ones first by default. An
 * operator with bank.manage closes a flag with a note of what they decided.
 */
export function OfficeAML() {
  const { t } = useI18n();
  const { can } = useAccess();
  const host = useSheetHost();
  const [filter, setFilter] = useState<Filter>("open");
  const [flags, setFlags] = useState<AMLFlag[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [reviewing, setReviewing] = useState<AMLFlag | null>(null);
  const request = useRef(0);
  const direction = useTabDirection(FILTERS, filter);

  const load = useCallback(
    async (after?: string) => {
      const id = ++request.current;
      setLoading(true);
      try {
        const page = await bankApi.amlFlags({ status: filter === "all" ? undefined : filter, cursor: after });
        if (id !== request.current) return;
        setFlags((current) => (after ? [...current, ...(page.data || [])] : page.data || []));
        setCursor(page.next_cursor);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      } finally {
        if (id === request.current) setLoading(false);
      }
    },
    [filter],
  );

  useEffect(() => {
    void load();
  }, [load]);

  async function review(note: string) {
    if (!reviewing) return;
    const updated = await bankApi.reviewAMLFlag(reviewing.id, note);
    // Out of the open list once decided; kept, updated, in the others.
    setFlags((current) =>
      filter === "open"
        ? current.filter((flag) => flag.id !== updated.id)
        : current.map((flag) => (flag.id === updated.id ? updated : flag)),
    );
    toast({ variant: "success", title: t("bank.office.reviewed_done") });
  }

  const header = (
    <PageHeader icon={<ShieldAlert className="size-5" />} title={t("bank.office.aml_title")} subtitle={t("bank.office.aml_subtitle")} />
  );

  if (error && flags.length === 0 && !loading) {
    return (
      <div className="space-y-6">
        {header}
        <OfficeState error={error} onRetry={() => void load()} />
      </div>
    );
  }

  const manage = can("bank.manage");

  return (
    <div className="space-y-6" {...host}>
      {header}
      <Tabs value={filter} onValueChange={(value) => setFilter(value as Filter)}>
        <TabsList variant="pills" aria-label={t("bank.office.aml_filter")}>
          {FILTERS.map((value) => (
            <TabsTrigger key={value} value={value} className="motion-press">
              {t(`bank.aml.${value}`)}
            </TabsTrigger>
          ))}
        </TabsList>

        {error ? (
          <Alert variant="danger" className="mt-4">
            {describeError(error, t)}
          </Alert>
        ) : null}

        {/* One panel, for whichever filter is chosen, keyed by it so the list
            arrives from the side its tab sits on. */}
        <TabsContent value={filter} key={filter} className="motion-tab mt-4" data-direction={direction}>
          <Card padding="none">
            {loading && flags.length === 0 ? (
              <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : flags.length === 0 ? (
              <EmptyState
                className="py-12"
                icon={<ShieldCheck />}
                title={filter === "open" ? t("bank.office.no_open_flags") : t("bank.office.no_flags")}
              />
            ) : (
              <Table containerClassName="rounded-none border-0">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("bank.office.flagged_at")}</TableHead>
                    <TableHead>{t("bank.office.account")}</TableHead>
                    <TableHead align="right">{t("bank.send.amount")}</TableHead>
                    <TableHead>{t("bank.office.rule")}</TableHead>
                    <TableHead>{t("bank.office.flag_status")}</TableHead>
                    <TableHead>
                      <span className="sr-only">{t("bank.office.actions")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {flags.map((flag, i) => {
                    const anim = appear(i % 100);
                    const incoming = flag.direction === "credit";
                    return (
                      <TableRow key={flag.id} className={anim.className} style={anim.style}>
                        <TableCell className="whitespace-nowrap text-muted">{formatMoment(flag.created_at)}</TableCell>
                        <TableCell>
                          <p className="font-medium text-foreground">{flag.holder_name}</p>
                          <p className="font-mono text-xs text-muted">{groupAccountNumber(flag.account_number)}</p>
                        </TableCell>
                        <TableCell align="right" className="tabular whitespace-nowrap">
                          <span
                            className={cn("inline-flex items-center gap-1 font-semibold", incoming ? "text-success" : "text-foreground")}
                          >
                            {incoming ? <ArrowDownLeft className="size-3" aria-hidden /> : <ArrowUpRight className="size-3" aria-hidden />}
                            <span className="sr-only">{incoming ? t("bank.transactions.in") : t("bank.transactions.out")} </span>
                            {money(flag.amount)}
                          </span>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{flag.code}</TableCell>
                        <TableCell>
                          <Badge variant="subtle" tone={flag.status === "open" ? "warning" : "success"} dot>
                            {t(`bank.aml.${flag.status}`)}
                          </Badge>
                          {flag.status === "reviewed" && flag.note ? (
                            <p className="mt-1 max-w-56 truncate text-xs text-muted" title={flag.note}>
                              {flag.note}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell align="right">
                          {flag.status === "open" && manage ? (
                            <Button size="sm" variant="outline" onClick={() => setReviewing(flag)}>
                              {t("bank.office.review")}
                            </Button>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      {!manage && flags.some((flag) => flag.status === "open") ? (
        <p className="text-xs text-muted">{t("bank.office.manage_hint")}</p>
      ) : null}

      {cursor ? (
        <div className="flex justify-center">
          <Button variant="outline" loading={loading} onClick={() => void load(cursor)}>
            {t("bank.transactions.more")}
          </Button>
        </div>
      ) : null}

      <ReasonSheet
        open={!!reviewing}
        onOpenChange={(open) => !open && setReviewing(null)}
        title={t("bank.office.review_title")}
        description={reviewing ? `${reviewing.holder_name} · ${money(reviewing.amount)} · ${reviewing.code}` : undefined}
        label={t("bank.office.decision_note")}
        confirmLabel={t("bank.office.mark_reviewed")}
        required={false}
        onConfirm={review}
      >
        {reviewing ? (
          <dl className="divide-y divide-line rounded-lg border border-line text-sm">
            <Row label={t("bank.office.account")} value={`${reviewing.holder_name} · ${groupAccountNumber(reviewing.account_number)}`} />
            <Row
              label={t("bank.send.amount")}
              value={`${reviewing.direction === "credit" ? t("bank.transactions.in") : t("bank.transactions.out")} · ${money(reviewing.amount)}`}
            />
            <Row label={t("bank.office.rule")} value={reviewing.code} />
            <Row label={t("bank.office.flagged_at")} value={formatMoment(reviewing.created_at)} />
          </dl>
        ) : null}
      </ReasonSheet>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 px-3 py-2">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end font-medium text-foreground">{value}</dd>
    </div>
  );
}
