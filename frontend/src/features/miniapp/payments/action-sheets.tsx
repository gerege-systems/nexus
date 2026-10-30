"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Button, Input, Textarea } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { formatMoney } from "@/shared/datetime";
import { miniappPaymentsApi, newIdempotencyKey, type DashPayment, type DashRefund } from "@/features/miniapp/api/miniapp-payments";
import { StackedSheet } from "@/shared/motion";
import { Row } from "../parts";
import { REASON_MAX, STEP_UP_AMOUNT, needsStepUp, refundAmountOf, refundable, validateRefund, type Action } from "./model";
import { describePaymentError } from "./parts";

/**
 * One Idempotency-Key per decision (§4.1: "үйлдэл бүр Idempotency-Key-г
 * консол өөрөө үүсгэнэ"). It is made when the sheet opens and kept through
 * every retry — a second click, a dropped connection, the repeat after a
 * fresh sign-in — so the module answers one capture or one refund however
 * often it is asked. A new decision (the sheet opened again, a different
 * amount or reason) is a new key: the module fingerprints the body, and the
 * same key with another body would be refused as a conflict.
 */
function useDecisionKey(): [string, () => void] {
  const [key, setKey] = useState(newIdempotencyKey);
  return [key, () => setKey(newIdempotencyKey())];
}

type SimpleAction = Exclude<Action, "refund">;

/**
 * "Capture / cancel / release this payment?" — the payment's amount and
 * what will happen, then the call. Closing without confirming changes
 * nothing.
 */
export function ActionSheet({
  payment,
  action,
  onClose,
  onDone,
}: {
  payment: DashPayment;
  action: SimpleAction | null;
  onClose: () => void;
  onDone: (after: DashPayment, accepted: boolean) => void;
}) {
  const { t } = useI18n();
  const [key, renew] = useDecisionKey();
  // The last action asked, so the sheet keeps its words while it slides out.
  const [shown, setShown] = useState<SimpleAction | null>(action);
  const [wasOpen, setWasOpen] = useState(!!action);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!!action !== wasOpen || (action && action !== shown)) {
    setWasOpen(!!action);
    if (action) {
      setShown(action);
      renew();
      setError("");
    }
  }

  async function confirm() {
    if (!shown) return;
    setSaving(true);
    setError("");
    try {
      const call =
        shown === "capture" ? miniappPaymentsApi.capture : shown === "cancel" ? miniappPaymentsApi.cancel : miniappPaymentsApi.unclaim;
      const after = await call(payment.id, key);
      onDone(after, after.status === "processing");
    } catch (err) {
      setError(describePaymentError(err, t));
    } finally {
      setSaving(false);
    }
  }

  const held = payment.status === "requires_capture";
  const verb = shown === "cancel" && held ? "release" : shown;

  return (
    <StackedSheet
      open={!!action}
      onOpenChange={(open) => !open && !saving && onClose()}
      title={verb ? t(`miniapp.payments.action.${verb}_title`) : ""}
      description={verb ? t(`miniapp.payments.action.${verb}_body`) : undefined}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={onClose}>
            {t("base.action.cancel")}
          </Button>
          <Button
            variant={shown === "capture" ? "primary" : "destructive"}
            className="flex-1"
            loading={saving}
            onClick={() => void confirm()}
          >
            {verb ? t(`miniapp.payments.action.${verb}`) : ""}
          </Button>
        </div>
      }
    >
      <dl className="divide-y divide-line rounded-lg border border-line text-sm">
        <Row label={t("miniapp.payments.field.id")}>
          <span className="font-mono text-xs">{payment.id}</span>
        </Row>
        <Row label={t("miniapp.payments.field.amount")}>{formatMoney(payment.amount)}</Row>
        {payment.reference ? <Row label={t("miniapp.payments.field.reference")}>{payment.reference}</Row> : null}
      </dl>
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

/**
 * A refund from the console (§4.1): an amount up to what is left (empty =
 * all of it) and a reason, which the merchant's records and the audit keep and
 * the person never sees. A live refund of a million or more asks the member
 * to sign in again first; the shell's sheet does that and the same request,
 * same key, goes again.
 */
export function RefundSheet({
  payment,
  open,
  onClose,
  onDone,
}: {
  payment: DashPayment;
  open: boolean;
  onClose: () => void;
  onDone: (refund: DashRefund) => void;
}) {
  const { t } = useI18n();
  const [key, renew] = useDecisionKey();
  const [wasOpen, setWasOpen] = useState(open);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const remaining = refundable(payment);
  const errors = validateRefund(amount, reason, remaining);
  const value = refundAmountOf(amount, remaining);
  const stepUp = !errors.amount && needsStepUp(payment, value);

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      renew();
      setAmount("");
      setReason("");
      setTouched(false);
      setError("");
    }
  }

  function edit(next: { amount?: string; reason?: string }) {
    if (next.amount !== undefined) setAmount(next.amount);
    if (next.reason !== undefined) setReason(next.reason);
    // Another body is another decision.
    renew();
    setError("");
  }

  async function submit() {
    setTouched(true);
    if (errors.amount || errors.reason) return;
    setSaving(true);
    setError("");
    try {
      const input = amount.trim() === "" ? { reason: reason.trim() } : { amount: value, reason: reason.trim() };
      const refund = await miniappPaymentsApi.refund(payment.id, input, key);
      onDone(refund);
    } catch (err) {
      setError(describePaymentError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={(next) => !next && !saving && onClose()}
      title={t("miniapp.payments.refund.title")}
      description={t("miniapp.payments.refund.subtitle", { remaining: formatMoney(remaining) })}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={onClose}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="destructive" className="flex-1" loading={saving} onClick={() => void submit()}>
            {t("miniapp.payments.refund.submit", { amount: formatMoney(Number.isNaN(value) ? 0 : value) })}
          </Button>
        </div>
      }
    >
      <Input
        label={t("miniapp.payments.refund.amount")}
        inputMode="numeric"
        suffix="₮"
        placeholder={String(remaining)}
        helperText={t("miniapp.payments.refund.amount_hint", { remaining: formatMoney(remaining) })}
        error={touched && errors.amount ? t(errors.amount, { remaining: formatMoney(remaining) }) : undefined}
        value={amount}
        onChange={(event) => edit({ amount: event.target.value })}
      />
      <Textarea
        label={t("miniapp.payments.refund.reason")}
        required
        maxLength={REASON_MAX}
        minRows={3}
        autoResize
        value={reason}
        helperText={t("miniapp.payments.refund.reason_hint", { count: [...reason.trim()].length, limit: REASON_MAX })}
        error={touched && errors.reason ? t(errors.reason, { limit: REASON_MAX }) : undefined}
        onChange={(event) => edit({ reason: event.target.value })}
      />
      {stepUp ? (
        <Alert variant="info" title={t("miniapp.payments.refund.step_up_title")}>
          {t("miniapp.payments.refund.step_up_body", { amount: formatMoney(STEP_UP_AMOUNT) })}
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="danger" live>
          {error}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
