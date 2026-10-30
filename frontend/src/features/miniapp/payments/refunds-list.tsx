"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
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
} from "@gerege-systems/ui";
import { Undo2 } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { REFUND_STATUSES, miniappPaymentsApi, type DashRefund, type RefundStatus } from "@/features/miniapp/api/miniapp-payments";
import { appear } from "@/shared/motion";
import { appearing } from "../parts";
import { ActorLabel, AppPicker, Moment, Money, PaymentsState, RefundStatusBadge } from "./parts";
import { PaymentDetail } from "./payment-detail";
import type { ConsoleContext } from "./payments-console";

const PAGE = 25;

/**
 * Every refund of the organisation's apps (§4.1 «Буцаалт»), newest first:
 * status, amount, reason, who asked (the app's backend or a member at the
 * console), and the payment it belongs to. A refund the app's clearing
 * account could not cover (settlement_shortfall) is explained, not hidden.
 */
export function RefundsList({ environment, apps, me, canAct }: ConsoleContext) {
  const { t } = useI18n();
  const [appId, setAppId] = useState("");
  const [status, setStatus] = useState<RefundStatus | "">("");
  const [items, setItems] = useState<DashRefund[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const request = useRef(0);
  const appNames = new Map(apps.map((app) => [app.id, app.name]));

  const load = useCallback(
    async (cursor?: string) => {
      const id = ++request.current;
      try {
        const page = await miniappPaymentsApi.refunds({
          environment,
          app_id: appId || undefined,
          status: status || undefined,
          cursor,
          limit: PAGE,
        });
        if (id !== request.current) return;
        setItems((current) => (cursor ? [...(current || []), ...(page.data || [])] : page.data || []));
        setNext(page.next_cursor || null);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      }
    },
    [environment, appId, status],
  );

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  async function more() {
    if (!next) return;
    setLoadingMore(true);
    await load(next);
    setLoadingMore(false);
  }

  // An action taken from the payment may have added or settled a refund.
  function changed() {
    void load();
  }

  return (
    <div className="space-y-4">
      <Card padding="none" {...appearing(0)}>
        <div className="grid gap-3 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3">
          <AppPicker apps={apps} value={appId} onChange={setAppId} />
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-foreground">{t("miniapp.payments.filter.status")}</p>
            <Select value={status || "__all"} onValueChange={(value) => setStatus(value === "__all" ? "" : (value as RefundStatus))}>
              <SelectTrigger aria-label={t("miniapp.payments.filter.status")} />
              <SelectContent>
                <SelectItem value="__all">{t("miniapp.payments.filter.all_statuses")}</SelectItem>
                {REFUND_STATUSES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {t(`miniapp.payments.refund_status.${value}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      <Card padding="none" {...appearing(1)}>
        <div className="border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">{t("miniapp.payments.refunds.title")}</h2>
          <p className="text-xs text-muted">{t("miniapp.payments.refunds.subtitle")}</p>
        </div>
        {error && !items ? (
          <div className="p-4">
            <PaymentsState error={error} onRetry={() => void load()} />
          </div>
        ) : !items ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState className="py-12" icon={<Undo2 />} title={t("miniapp.payments.refunds.empty")} />
        ) : (
          <Table containerClassName="rounded-none border-0">
            <TableHeader>
              <TableRow>
                <TableHead>{t("miniapp.payments.col.created")}</TableHead>
                <TableHead>{t("miniapp.payments.col.refund")}</TableHead>
                <TableHead>{t("miniapp.payments.col.app")}</TableHead>
                <TableHead align="right">{t("miniapp.payments.col.amount")}</TableHead>
                <TableHead>{t("miniapp.payments.col.status")}</TableHead>
                <TableHead>{t("miniapp.payments.col.reason")}</TableHead>
                <TableHead>{t("miniapp.payments.col.actor")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((refund, i) => {
                const anim = appear(i % 20);
                return (
                  <TableRow key={refund.id} className={anim.className} style={anim.style}>
                    <TableCell>
                      <Moment at={refund.created_at} className="text-xs" />
                    </TableCell>
                    <TableCell>
                      <span className="block font-mono text-xs text-muted">{refund.id}</span>
                      <button
                        type="button"
                        className="block text-start font-mono text-xs text-foreground hover:underline focus-visible:underline"
                        onClick={() => setOpen(refund.intent_id)}
                        aria-label={t("miniapp.payments.list.open_for", { id: refund.intent_id })}
                      >
                        {refund.intent_id}
                      </button>
                    </TableCell>
                    <TableCell className="text-sm">{appNames.get(refund.app_id) ?? "—"}</TableCell>
                    <TableCell align="right">
                      <Money amount={refund.amount} className="font-medium" />
                    </TableCell>
                    <TableCell>
                      <RefundStatusBadge status={refund.status} />
                      {refund.failure_code === "settlement_shortfall" ? (
                        <p className="mt-1 max-w-56 text-xs text-danger">{t("miniapp.payments.refund.shortfall")}</p>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <span className="block max-w-64 break-words text-xs text-muted">{refund.reason || "—"}</span>
                    </TableCell>
                    <TableCell className="text-xs">
                      <ActorLabel actor={refund.actor} me={me} />
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
        {items && next ? (
          <div className="border-t border-line p-3 text-center">
            <Button variant="ghost" size="sm" loading={loadingMore} onClick={() => void more()}>
              {t("miniapp.action.load_more")}
            </Button>
          </div>
        ) : null}
      </Card>

      <PaymentDetail paymentId={open} me={me} canAct={canAct} onClose={() => setOpen(null)} onChanged={changed} />
    </div>
  );
}
