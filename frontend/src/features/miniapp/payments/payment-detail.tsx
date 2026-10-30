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
  Skeleton,
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineTime,
  TimelineTitle,
  toast,
} from "@gerege-systems/ui";
import { Ban, CircleCheck, HandCoins, Unlink } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoney } from "@/shared/datetime";
import { miniappPaymentsApi, type DashPayment, type DashPaymentDetail, type DashRefund } from "@/features/miniapp/api/miniapp-payments";
import { StackedSheet } from "@/shared/motion";
import { Row } from "../parts";
import { DELIVERY_TONE, prettyPayload } from "../sandbox";
import { TIMELINE_TONE, actionsFor, refundable, type Action } from "./model";
import { ActorLabel, Moment, Money, PaymentStatus, PaymentsState, PresentmentLabel, RefundStatusBadge } from "./parts";
import { ActionSheet, RefundSheet } from "./action-sheets";

const ACTION_ICON: Record<Action, typeof Ban> = {
  capture: CircleCheck,
  refund: HandCoins,
  unclaim: Unlink,
  cancel: Ban,
};

/**
 * One payment, as the support desk needs it (§4.1 «Дэлгэрэнгүй»): every
 * field, its life as a timeline (created → claimed → held/captured or
 * canceled/expired → each refund → the settlement that took it in), its
 * refunds, the webhook events about it and how their delivery went, and its
 * metadata. The actions the member's role allows sit at the top.
 */
export function PaymentDetail({
  paymentId,
  me,
  canAct,
  onClose,
  onChanged,
}: {
  paymentId: string | null;
  me: string | null;
  canAct: boolean;
  onClose: () => void;
  onChanged: (payment: DashPayment) => void;
}) {
  const { t } = useI18n();
  const [shownId, setShownId] = useState(paymentId);
  const [detail, setDetail] = useState<DashPaymentDetail | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [action, setAction] = useState<Exclude<Action, "refund"> | null>(null);
  const [refunding, setRefunding] = useState(false);
  const request = useRef(0);
  if (paymentId && paymentId !== shownId) {
    setShownId(paymentId);
    setDetail(null);
    setError(null);
  }

  const load = useCallback(async (id: string) => {
    const seq = ++request.current;
    try {
      const answer = await miniappPaymentsApi.payment(id);
      if (seq !== request.current) return null;
      setDetail(answer);
      setError(null);
      return answer;
    } catch (err) {
      if (seq === request.current) setError(err);
      return null;
    }
  }, []);

  useEffect(() => {
    if (paymentId) void load(paymentId);
  }, [paymentId, load]);

  async function refreshAfter() {
    if (!shownId) return;
    const fresh = await load(shownId);
    if (fresh) onChanged(fresh);
  }

  function actionDone(after: DashPayment, accepted: boolean) {
    setAction(null);
    toast({
      variant: "success",
      title: accepted
        ? t("miniapp.payments.action.accepted")
        : t("miniapp.payments.action.done", { status: t(`miniapp.intent_status.${after.status}`) }),
    });
    onChanged(after);
    void refreshAfter();
  }

  function refundDone(refund: DashRefund) {
    setRefunding(false);
    if (refund.status === "failed") {
      toast({
        variant: "danger",
        title:
          refund.failure_code === "settlement_shortfall" ? t("miniapp.payments.refund.shortfall") : t("miniapp.payments.refund.failed"),
      });
    } else {
      toast({
        variant: "success",
        title:
          refund.status === "pending"
            ? t("miniapp.payments.refund.pending")
            : t("miniapp.payments.refund.done", { amount: formatMoney(refund.amount) }),
      });
    }
    void refreshAfter();
  }

  const actions = detail && canAct ? actionsFor(detail) : [];

  return (
    <>
      <StackedSheet
        open={!!paymentId}
        onOpenChange={(open) => !open && onClose()}
        title={t("miniapp.payments.detail.title")}
        description={shownId ?? undefined}
        className="sm:max-w-xl"
      >
        {error && !detail ? (
          <PaymentsState error={error} onRetry={() => shownId && void load(shownId)} />
        ) : !detail ? (
          <div className="space-y-3" role="status" aria-label={t("base.message.loading")}>
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3">
              <Money amount={detail.amount} className="text-2xl font-semibold text-foreground" />
              <PaymentStatus status={detail.status} />
              <Badge variant="outline" tone={detail.livemode ? "accent" : "neutral"}>
                {t(`miniapp.environment.${detail.livemode ? "live" : "test"}`)}
              </Badge>
            </div>

            {actions.length > 0 ? (
              <div className="flex flex-wrap gap-2" role="group" aria-label={t("miniapp.payments.detail.actions")}>
                {actions.map((value) => {
                  const Icon = ACTION_ICON[value];
                  const verb = value === "cancel" && detail.status === "requires_capture" ? "release" : value;
                  return (
                    <Button
                      key={value}
                      size="sm"
                      variant={value === "capture" ? "primary" : "outline"}
                      leadingIcon={<Icon aria-hidden />}
                      onClick={() => (value === "refund" ? setRefunding(true) : setAction(value))}
                    >
                      {t(`miniapp.payments.action.${verb}`)}
                    </Button>
                  );
                })}
              </div>
            ) : !canAct &&
              (detail.status === "requires_capture" || detail.status === "succeeded" || detail.status === "partially_refunded") ? (
              <p className="text-xs text-muted">{t("miniapp.payments.detail.no_actions", { permission: "miniapp.payments" })}</p>
            ) : null}

            {detail.failure_code ? (
              <Alert variant="danger">{t("miniapp.payments.detail.failure", { code: detail.failure_code })}</Alert>
            ) : null}

            <dl className="divide-y divide-line rounded-lg border border-line text-sm">
              <Row label={t("miniapp.payments.field.app")}>{detail.app_slug}</Row>
              {detail.reference ? <Row label={t("miniapp.payments.field.reference")}>{detail.reference}</Row> : null}
              {detail.description ? <Row label={t("miniapp.payments.field.description")}>{detail.description}</Row> : null}
              <Row label={t("miniapp.payments.field.user_ref")}>
                {detail.user_ref ? (
                  <span className="font-mono text-xs">{detail.user_ref}</span>
                ) : (
                  <span className="text-muted">{t("miniapp.payments.field.unclaimed")}</span>
                )}
              </Row>
              <Row label={t("miniapp.payments.field.presentment")}>
                <PresentmentLabel presentment={detail.presentment} />
              </Row>
              {detail.terminal_label || detail.terminal ? (
                <Row label={t("miniapp.payments.field.terminal")}>{detail.terminal_label || detail.terminal}</Row>
              ) : null}
              {detail.sub_merchant_name || detail.sub_merchant ? (
                <Row label={t("miniapp.payments.field.sub_merchant")}>{detail.sub_merchant_name || detail.sub_merchant}</Row>
              ) : null}
              <Row label={t("miniapp.payments.field.capture_method")}>{t(`miniapp.payments.capture_method.${detail.capture_method}`)}</Row>
              <Row label={t("miniapp.payments.field.created")}>
                <Moment at={detail.created_at} />
              </Row>
              {detail.claimed_at ? (
                <Row label={t("miniapp.payments.field.claimed")}>
                  <Moment at={detail.claimed_at} />
                </Row>
              ) : null}
              {detail.confirmed_at ? (
                <Row label={t("miniapp.payments.field.confirmed")}>
                  <Moment at={detail.confirmed_at} />
                </Row>
              ) : null}
              {detail.status === "requires_confirmation" ? (
                <Row label={t("miniapp.payments.field.expires")}>
                  <Moment at={detail.expires_at} />
                </Row>
              ) : null}
              {detail.capture_before && detail.status === "requires_capture" ? (
                <Row label={t("miniapp.payments.field.capture_before")}>
                  <Moment at={detail.capture_before} />
                </Row>
              ) : null}
              {detail.refunded_amount > 0 ? (
                <Row label={t("miniapp.payments.field.refunded")}>
                  <Money amount={detail.refunded_amount} />{" "}
                  <span className="text-muted">/ {t("miniapp.payments.field.remaining", { amount: formatMoney(refundable(detail)) })}</span>
                </Row>
              ) : null}
              {detail.fee !== null ? (
                <Row label={t("miniapp.payments.field.fee")}>
                  <Money amount={detail.fee} />
                </Row>
              ) : null}
              {detail.net !== null ? (
                <Row label={t("miniapp.payments.field.net")}>
                  <Money amount={detail.net} />
                </Row>
              ) : null}
            </dl>

            <section className="space-y-2" aria-labelledby="payment-timeline">
              <h3 id="payment-timeline" className="text-sm font-medium text-foreground">
                {t("miniapp.payments.detail.timeline")}
              </h3>
              <Timeline>
                {detail.timeline.map((entry, i) => (
                  <TimelineItem
                    key={`${entry.kind}-${entry.at}-${i}`}
                    isLast={i === detail.timeline.length - 1}
                    bullet={
                      <span aria-hidden className={`block size-2.5 rounded-full ${BULLET[TIMELINE_TONE[entry.kind] ?? "neutral"]}`} />
                    }
                  >
                    <TimelineTitle>
                      {t(`miniapp.payments.timeline.${entry.kind}`)}
                      {entry.amount !== undefined ? <span className="tabular text-muted"> · {formatMoney(entry.amount)}</span> : null}
                    </TimelineTitle>
                    <TimelineTime dateTime={entry.at}>
                      <Moment at={entry.at} />
                    </TimelineTime>
                    <TimelineDescription>
                      <ActorLabel actor={entry.actor} me={me} />
                      {entry.refund ? <span className="font-mono"> · {entry.refund}</span> : null}
                      {entry.settlement ? <span className="font-mono"> · {entry.settlement}</span> : null}
                    </TimelineDescription>
                  </TimelineItem>
                ))}
              </Timeline>
            </section>

            <section className="space-y-2" aria-labelledby="payment-refunds">
              <h3 id="payment-refunds" className="text-sm font-medium text-foreground">
                {t("miniapp.payments.detail.refunds")}
              </h3>
              {detail.refunds.length === 0 ? (
                <p className="text-sm text-muted">{t("miniapp.payments.detail.no_refunds")}</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                  {detail.refunds.map((refund) => (
                    <li key={refund.id} className="space-y-1 px-3 py-2">
                      <p className="flex flex-wrap items-center gap-2">
                        <Money amount={refund.amount} className="font-medium" />
                        <RefundStatusBadge status={refund.status} />
                        <span className="text-xs text-muted">
                          <ActorLabel actor={refund.actor} me={me} />
                        </span>
                        <Moment at={refund.created_at} className="ms-auto text-xs text-muted" />
                      </p>
                      {refund.reason ? <p className="break-words text-xs text-muted">{refund.reason}</p> : null}
                      {refund.failure_code === "settlement_shortfall" ? (
                        <p className="text-xs text-danger">{t("miniapp.payments.refund.shortfall")}</p>
                      ) : null}
                      <p className="font-mono text-xs text-muted">{refund.id}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="space-y-2" aria-labelledby="payment-events">
              <h3 id="payment-events" className="text-sm font-medium text-foreground">
                {t("miniapp.payments.detail.events")}
              </h3>
              {detail.events.length === 0 ? (
                <p className="text-sm text-muted">{t("miniapp.payments.detail.no_events")}</p>
              ) : (
                <ul className="divide-y divide-line rounded-lg border border-line text-sm">
                  {detail.events.map((event) => (
                    <li key={event.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                      <span className="font-mono text-xs text-foreground">{event.type}</span>
                      <Badge variant="subtle" tone={DELIVERY_TONE[event.status] ?? "neutral"} dot>
                        {t(`miniapp.delivery_status.${event.status}`)}
                      </Badge>
                      <span className="text-xs text-muted">
                        {t("miniapp.deliveries.attempts", { count: event.attempts })}
                        {event.last_status_code ? ` · HTTP ${event.last_status_code}` : ""}
                      </span>
                      <Moment at={event.created_at} className="ms-auto text-xs text-muted" />
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {detail.metadata && Object.keys(detail.metadata).length > 0 ? (
              <section className="space-y-1.5">
                <h3 className="text-sm font-medium text-foreground">{t("miniapp.payments.detail.metadata")}</h3>
                <pre
                  className="max-h-64 overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs text-foreground"
                  tabIndex={0}
                >
                  {prettyPayload(detail.metadata)}
                </pre>
              </section>
            ) : null}
          </>
        )}
      </StackedSheet>

      {detail ? (
        <>
          <ActionSheet payment={detail} action={action} onClose={() => setAction(null)} onDone={actionDone} />
          <RefundSheet payment={detail} open={refunding} onClose={() => setRefunding(false)} onDone={refundDone} />
        </>
      ) : null}
    </>
  );
}

const BULLET: Record<string, string> = {
  neutral: "bg-muted",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  accent: "bg-accent",
};
