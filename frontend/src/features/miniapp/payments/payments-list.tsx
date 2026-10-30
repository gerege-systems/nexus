"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Input,
  MultiSelect,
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
import { Download, FlaskConical, Inbox, Search, SlidersHorizontal, X } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { INTENT_STATUSES } from "@/features/miniapp/api/miniapp-console";
import {
  PRESENTMENTS,
  miniappPaymentsApi,
  type DashPayment,
  type IntentStatus,
  type Presentment,
  type SubMerchantOption,
  type TerminalOption,
} from "@/features/miniapp/api/miniapp-payments";
import { appear } from "@/shared/motion";
import { appearing } from "../parts";
import { EMPTY_FILTER, PAYMENT_ID_RE, activeFilters, filterError, toPaymentFilter, withParam, type FilterValues } from "./model";
import { AppPicker, Money, Moment, PaymentStatus, PaymentsState, PresentmentLabel, describePaymentError, saveFile } from "./parts";
import { PaymentDetail } from "./payment-detail";
import type { ConsoleContext } from "./payments-console";

const PAGE = 25;
const APPS_PATH = "/apps/miniapp/apps";

/**
 * Every payment of the organisation's apps (§4.1 «Төлбөр»), newest first:
 * filtered by app, status, presentment, terminal, sub-merchant, date and
 * amount, searched by an exact `pi_…`, reference or user_ref, paged by
 * cursor and exported as CSV with the same filter. A row opens the payment.
 *
 * `appId` fixes the app — the same list inside one app's editor.
 */
export function PaymentsList({ environment, apps, me, canAct, canFinance, appId }: ConsoleContext & { appId?: string }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<FilterValues>(() => ({ ...EMPTY_FILTER, app_id: appId ?? "" }));
  const [applied, setApplied] = useState<FilterValues>(draft);
  const [showMore, setShowMore] = useState(false);
  const [items, setItems] = useState<DashPayment[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [terminals, setTerminals] = useState<TerminalOption[]>([]);
  const [subs, setSubs] = useState<SubMerchantOption[]>([]);
  const request = useRef(0);
  const problem = filterError(draft);
  const appNames = new Map(apps.map((app) => [app.id, app.name]));

  const load = useCallback(
    async (cursor?: string) => {
      const id = ++request.current;
      try {
        const page = await miniappPaymentsApi.payments({ ...toPaymentFilter(environment, applied), cursor, limit: PAGE });
        if (id !== request.current) return;
        setItems((current) => (cursor ? [...(current || []), ...(page.data || [])] : page.data || []));
        setNext(page.next_cursor || null);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      }
    },
    [environment, applied],
  );

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  // A payment named in the address opens over the list (a link from a
  // refund, a support ticket, the browser's history).
  useEffect(() => {
    const pi = new URLSearchParams(window.location.search).get("pi");
    if (pi && PAYMENT_ID_RE.test(pi)) setOpen(pi);
  }, []);

  // Terminals and sub-merchants belong to one app; they are offered once one is chosen.
  useEffect(() => {
    let alive = true;
    setTerminals([]);
    setSubs([]);
    if (!draft.app_id) return;
    miniappPaymentsApi.terminals(draft.app_id).then(
      (answer) => alive && setTerminals(answer.data || []),
      () => undefined,
    );
    miniappPaymentsApi.subMerchants(draft.app_id).then(
      (answer) => alive && setSubs(answer.data || []),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [draft.app_id]);

  function openPayment(id: string | null) {
    setOpen(id);
    const query = withParam(window.location.search, "pi", id);
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${query}`);
  }

  // A select applies at once; what is typed applies on «Шүүх».
  function pick(patch: Partial<FilterValues>) {
    const value = { ...draft, ...patch };
    if (patch.app_id !== undefined && patch.app_id !== draft.app_id) {
      value.terminal_id = "";
      value.sub_merchant_id = "";
    }
    setDraft(value);
    if (!filterError(value)) setApplied(value);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!problem) setApplied(draft);
  }

  function clear() {
    const value = { ...EMPTY_FILTER, app_id: appId ?? "" };
    setDraft(value);
    setApplied(value);
  }

  async function more() {
    if (!next) return;
    setLoadingMore(true);
    await load(next);
    setLoadingMore(false);
  }

  async function exportCSV() {
    setExporting(true);
    try {
      const file = await miniappPaymentsApi.paymentsCsv(toPaymentFilter(environment, applied));
      saveFile(file.blob, file.filename);
    } catch (err) {
      toast({ variant: "danger", title: describePaymentError(err, t) });
    } finally {
      setExporting(false);
    }
  }

  // The detail's actions hand the payment back as it now is.
  function replace(payment: DashPayment) {
    setItems((current) => (current || []).map((p) => (p.id === payment.id ? { ...p, ...payment } : p)));
  }

  const statusOptions = INTENT_STATUSES.map((value) => ({ value, label: t(`miniapp.intent_status.${value}`) }));
  const count = activeFilters(applied) - (appId ? 1 : 0);

  return (
    <div className="space-y-4">
      <Card padding="none" {...appearing(0)}>
        <form className="space-y-3 px-4 py-3" onSubmit={submit} noValidate role="search" aria-label={t("miniapp.payments.filter.title")}>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-56 flex-1">
              <Input
                label={t("miniapp.payments.filter.search")}
                placeholder={t("miniapp.payments.filter.search_hint")}
                value={draft.q}
                maxLength={128}
                prefix={<Search className="size-4" aria-hidden />}
                clearable
                onClear={() => pick({ q: "" })}
                onChange={(event) => setDraft({ ...draft, q: event.target.value })}
              />
            </div>
            <div className="min-w-56 flex-1">
              <MultiSelect
                label={t("miniapp.payments.filter.status")}
                options={statusOptions}
                value={draft.statuses}
                onChange={(value) => pick({ statuses: value as IntentStatus[] })}
                placeholder={t("miniapp.payments.filter.all_statuses")}
                clearable
                maxVisibleChips={2}
              />
            </div>
            {!appId ? (
              <div className="w-56">
                <AppPicker apps={apps} value={draft.app_id} onChange={(id) => pick({ app_id: id })} />
              </div>
            ) : null}
            <div className="flex gap-2">
              <Button
                type="button"
                variant="ghost"
                size="md"
                leadingIcon={<SlidersHorizontal aria-hidden />}
                aria-expanded={showMore}
                onClick={() => setShowMore(!showMore)}
              >
                {count > 0 ? t("miniapp.payments.filter.more_count", { count }) : t("miniapp.payments.filter.more")}
              </Button>
              <Button type="submit" variant="secondary" disabled={!!problem}>
                {t("miniapp.payments.filter.apply")}
              </Button>
            </div>
          </div>

          {showMore ? (
            <div className="grid gap-3 border-t border-line pt-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">{t("miniapp.payments.filter.presentment")}</p>
                <Select
                  value={draft.presentment || "__all"}
                  onValueChange={(value) => pick({ presentment: value === "__all" ? "" : (value as Presentment) })}
                >
                  <SelectTrigger aria-label={t("miniapp.payments.filter.presentment")} />
                  <SelectContent>
                    <SelectItem value="__all">{t("miniapp.payments.filter.all_presentments")}</SelectItem>
                    {PRESENTMENTS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`miniapp.payments.presentment.${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {draft.app_id && terminals.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-foreground">{t("miniapp.payments.filter.terminal")}</p>
                  <Select
                    value={draft.terminal_id || "__all"}
                    onValueChange={(value) => pick({ terminal_id: value === "__all" ? "" : value })}
                  >
                    <SelectTrigger aria-label={t("miniapp.payments.filter.terminal")} />
                    <SelectContent>
                      <SelectItem value="__all">{t("miniapp.payments.filter.all_terminals")}</SelectItem>
                      {terminals.map((terminal) => (
                        <SelectItem key={terminal.id} value={terminal.id}>
                          {terminal.label || terminal.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              {draft.app_id && subs.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-foreground">{t("miniapp.payments.filter.sub_merchant")}</p>
                  <Select
                    value={draft.sub_merchant_id || "__all"}
                    onValueChange={(value) => pick({ sub_merchant_id: value === "__all" ? "" : value })}
                  >
                    <SelectTrigger aria-label={t("miniapp.payments.filter.sub_merchant")} />
                    <SelectContent>
                      <SelectItem value="__all">{t("miniapp.payments.filter.all_sub_merchants")}</SelectItem>
                      {subs.map((sub) => (
                        <SelectItem key={sub.id} value={sub.id}>
                          {sub.display_name || sub.code}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              ) : null}
              <Input
                label={t("miniapp.payments.filter.from")}
                type="date"
                value={draft.from}
                max={draft.to || undefined}
                onChange={(event) => setDraft({ ...draft, from: event.target.value })}
              />
              <Input
                label={t("miniapp.payments.filter.to")}
                type="date"
                value={draft.to}
                min={draft.from || undefined}
                onChange={(event) => setDraft({ ...draft, to: event.target.value })}
              />
              <Input
                label={t("miniapp.payments.filter.amount_min")}
                inputMode="numeric"
                suffix="₮"
                value={draft.amount_min}
                onChange={(event) => setDraft({ ...draft, amount_min: event.target.value })}
              />
              <Input
                label={t("miniapp.payments.filter.amount_max")}
                inputMode="numeric"
                suffix="₮"
                value={draft.amount_max}
                onChange={(event) => setDraft({ ...draft, amount_max: event.target.value })}
              />
              <div className="flex items-end">
                <Button type="button" variant="ghost" leadingIcon={<X aria-hidden />} onClick={clear}>
                  {t("miniapp.payments.filter.clear")}
                </Button>
              </div>
            </div>
          ) : null}
          {problem ? (
            <Alert variant="danger" live>
              {t(problem)}
            </Alert>
          ) : null}
        </form>
      </Card>

      <Card padding="none" {...appearing(1)}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.payments.list.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.payments.list.subtitle")}</p>
          </div>
          {canFinance ? (
            <Button variant="outline" size="sm" leadingIcon={<Download aria-hidden />} loading={exporting} onClick={() => void exportCSV()}>
              {t("miniapp.payments.export_csv")}
            </Button>
          ) : (
            <span className="text-xs text-muted">{t("miniapp.payments.export_needs_finance")}</span>
          )}
        </div>

        {error && !items ? (
          <div className="p-4">
            <PaymentsState error={error} onRetry={() => void load()} />
          </div>
        ) : !items ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={environment === "test" ? <FlaskConical /> : <Inbox />}
            title={count > 0 || applied.q ? t("miniapp.payments.list.empty_filtered") : t(`miniapp.payments.list.empty_${environment}`)}
            description={environment === "test" ? t("miniapp.payments.list.empty_test_hint") : t("miniapp.payments.list.empty_live_hint")}
            action={
              environment === "test" ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={APPS_PATH}>{t("miniapp.payments.list.open_sandbox")}</Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{t("miniapp.payments.col.created")}</TableHead>
                <TableHead>{t("miniapp.payments.col.payment")}</TableHead>
                {!appId ? <TableHead>{t("miniapp.payments.col.app")}</TableHead> : null}
                <TableHead align="right">{t("miniapp.payments.col.amount")}</TableHead>
                <TableHead>{t("miniapp.payments.col.status")}</TableHead>
                <TableHead>{t("miniapp.payments.col.where")}</TableHead>
                <TableHead align="right">{t("miniapp.payments.col.refunded")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((payment, i) => {
                const anim = appear(i % 20);
                const where = [payment.terminal_label, payment.sub_merchant_name].filter(Boolean).join(" · ");
                return (
                  <TableRow key={payment.id} className={anim.className} style={anim.style}>
                    <TableCell>
                      <Moment at={payment.created_at} className="text-xs" />
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        className="block max-w-56 text-start font-mono text-xs text-foreground hover:underline focus-visible:underline"
                        onClick={() => openPayment(payment.id)}
                        aria-label={t("miniapp.payments.list.open_for", { id: payment.id })}
                      >
                        {payment.id}
                      </button>
                      {payment.reference ? <span className="block max-w-56 truncate text-xs text-muted">{payment.reference}</span> : null}
                    </TableCell>
                    {!appId ? <TableCell className="text-sm">{appNames.get(payment.app_id) ?? payment.app_slug}</TableCell> : null}
                    <TableCell align="right">
                      <Money amount={payment.amount} className="font-medium" />
                    </TableCell>
                    <TableCell>
                      <PaymentStatus status={payment.status} />
                    </TableCell>
                    <TableCell>
                      <span className="flex items-center gap-2">
                        <PresentmentLabel presentment={payment.presentment} iconOnly />
                        {where ? <span className="max-w-40 truncate text-xs text-muted">{where}</span> : null}
                      </span>
                    </TableCell>
                    <TableCell align="right">
                      {payment.refunded_amount > 0 ? (
                        <Money amount={payment.refunded_amount} className="text-muted" />
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {error && items ? (
          <div className="px-4 pb-3">
            <Alert variant="danger">{describePaymentError(error, t)}</Alert>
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

      <PaymentDetail paymentId={open} me={me} canAct={canAct} onClose={() => openPayment(null)} onChanged={replace} />
    </div>
  );
}
