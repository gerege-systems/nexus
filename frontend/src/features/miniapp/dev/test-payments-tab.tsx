"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState, type FormEvent } from "react";
import dynamic from "next/dynamic";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  cn,
  toast,
} from "@gerege-systems/ui";
import { CheckCircle2, Clock, CreditCard, FlaskConical, Hand, QrCode, XCircle } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { formatMoment, formatMoney } from "@/shared/datetime";
import { kindOf, type DevApp } from "@/features/miniapp/api/miniapp";
import {
  PRESENTMENTS,
  miniappConsoleApi,
  type CaptureMethod,
  type PaymentIntent,
  type Presentment,
  type SandboxTerminal,
  type SimulateAction,
  type TestUser,
} from "@/features/miniapp/api/miniapp-console";
import { StackedSheet, appear } from "@/shared/motion";
import { CopyField, IconChip, MiniappState, appearing } from "../parts";
import { describeMiniappError, issuesByField, issuesOf } from "../form";
import { DESCRIPTION_MAX, INTENT_TONE, MAX_AMOUNT, MIN_AMOUNT, PAYABLE, amountOk, parseAmount, simulations, testOutcome } from "../sandbox";

// Drawn only when there is a link to draw, as the pay page does (src/features/pay/pay-link.tsx).
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

/** The three amounts that show the three outcomes, one tap each. */
const SAMPLES = [10_000, 10_001, 10_002] as const;
/** The tester select's value for "me": the simulation then plays the caller (the app's owner or a tester). */
const ME = "me";

/**
 * Test-mode payment intents and the person's side of them played from here —
 * so an app's handling of every outcome and its webhooks can be exercised with
 * nobody holding a phone and no money moving. The amount decides, as OMAS
 * says: …01 is declined, …02 is canceled, anything else succeeds (or waits for
 * its capture, for a manual intent).
 *
 * An `app` intent (a mini app's) is payable by the developer and confirmed
 * with one button, as before. A claimless one (the module's 1.10.0) — a QR, a
 * redirect checkout, a terminal's sticker — belongs to nobody until a phone
 * claims it: its `pay_url` is shown as a QR a tester's phone can open, and the
 * simulation (`miniapp.develop`) plays that phone instead — claim as a tester,
 * confirm, decline, or let the time run out — with the same events a real one
 * would cause.
 */
export function TestPaymentsTab({ app, manage }: { app: DevApp; manage: boolean }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const [items, setItems] = useState<PaymentIntent[] | null>(null);
  const [next, setNext] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [amount, setAmount] = useState("10000");
  const [description, setDescription] = useState("");
  const [capture, setCapture] = useState<CaptureMethod>("automatic");
  // A merchant has no mini app to pay inside: its intents are claimless.
  const [presentment, setPresentment] = useState<Presentment>(kindOf(app) === "merchant" ? "qr" : "app");
  const [terminalId, setTerminalId] = useState("");
  const [returnUrl, setReturnUrl] = useState("");
  const [terminals, setTerminals] = useState<SandboxTerminal[] | null>(null);
  const [testers, setTesters] = useState<TestUser[]>([]);
  const [tester, setTester] = useState(ME);
  const [fieldError, setFieldError] = useState<{ amount?: string; description?: string; terminal_id?: string; return_url?: string }>({});
  const [formError, setFormError] = useState("");
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  // A claimless intent's link exists only in the answer that created it.
  const [payUrls, setPayUrls] = useState<Record<string, string>>({});
  const [qr, setQr] = useState<{ id: string; url: string } | null>(null);
  const payments = kindOf(app) === "merchant" || app.scopes.includes("payments");
  const simulate = manage && can("miniapp.develop");
  const parsed = parseAmount(amount);

  const load = useCallback(
    async (cursor?: string) => {
      try {
        const page = await miniappConsoleApi.testIntents(app.id, cursor);
        setItems((current) => (cursor ? [...(current || []), ...(page.items || [])] : page.items || []));
        setNext(page.next_cursor || undefined);
        setError(null);
      } catch (err) {
        setError(err);
      }
    },
    [app.id],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const loadTesters = useCallback(() => {
    miniappConsoleApi.testUsers(app.id).then(
      (answer) => setTesters(answer.items || []),
      () => setTesters([]),
    );
  }, [app.id]);

  useEffect(() => {
    if (simulate) loadTesters();
  }, [simulate, loadTesters]);

  // The terminals once a terminal intent is asked for, or a sticker may be tapped.
  useEffect(() => {
    if ((presentment !== "terminal" && !simulate) || terminals) return;
    miniappConsoleApi.terminals(app.id).then(
      (answer) => setTerminals(answer.data || []),
      () => setTerminals([]),
    );
  }, [presentment, simulate, terminals, app.id]);

  function replace(intent: PaymentIntent) {
    setItems((current) => (current || []).map((i) => (i.id === intent.id ? intent : i)));
  }

  async function create(event: FormEvent) {
    event.preventDefault();
    const errors: typeof fieldError = {};
    if (!amountOk(parsed))
      errors.amount = t("miniapp.test_payments.error_amount", { min: formatMoney(MIN_AMOUNT), max: formatMoney(MAX_AMOUNT) });
    if (!description.trim()) errors.description = t("miniapp.test_payments.error_description");
    if (presentment === "terminal" && !terminalId) errors.terminal_id = t("miniapp.sandbox.error_terminal");
    setFieldError(errors);
    if (Object.keys(errors).length > 0) return;
    setCreating(true);
    setFormError("");
    try {
      const created = await miniappConsoleApi.createTestIntent(app.id, {
        amount: parsed,
        description: description.trim(),
        capture_method: capture,
        // `app` is what an older module makes without being told.
        ...(presentment === "app" ? {} : { presentment }),
        ...(presentment === "terminal" ? { terminal_id: terminalId } : {}),
        ...(presentment === "redirect" && returnUrl.trim() ? { return_url: returnUrl.trim() } : {}),
      });
      setItems((current) => [created, ...(current || []).filter((i) => i.id !== created.id)]);
      if ("pay_url" in created && created.pay_url) {
        setPayUrls((current) => ({ ...current, [created.id]: created.pay_url }));
        setQr({ id: created.id, url: created.pay_url });
      }
      toast({ variant: "success", title: t("miniapp.test_payments.created") });
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      if (byField.amount || byField.description || byField.terminal_id || byField.return_url) {
        setFieldError({
          amount: byField.amount,
          description: byField.description,
          terminal_id: byField.terminal_id,
          return_url: byField.return_url,
        });
      } else setFormError(describeMiniappError(err, t));
    } finally {
      setCreating(false);
    }
  }

  async function run(intent: PaymentIntent, action: SimulateAction | "confirm_app") {
    setBusy(`${intent.id}:${action}`);
    try {
      const after =
        action === "confirm_app"
          ? await miniappConsoleApi.confirmTestIntent(app.id, intent.id)
          : await miniappConsoleApi.simulate(app.id, intent.id, action, action === "claim" && tester !== ME ? tester : undefined);
      replace(after);
      toast({
        variant: after.status === "failed" ? "danger" : "success",
        title: t("miniapp.test_payments.confirmed", { status: t(`miniapp.intent_status.${after.status}`) }),
      });
    } catch (err) {
      // A 409 carries the intent as it is now; show that rather than the old row.
      const current = (err as { body?: { payment_intent?: PaymentIntent } } | null)?.body?.payment_intent;
      if (current) replace(current);
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    } finally {
      setBusy(null);
    }
  }

  // A tester's phone at a terminal's sticker: its open test intent claimed, as a tap claims it.
  async function tap(terminal: SandboxTerminal) {
    setBusy(`tap:${terminal.id}`);
    try {
      const claimed = await miniappConsoleApi.simulateTap(app.id, terminal.id, tester !== ME ? tester : undefined);
      setItems((current) => [claimed, ...(current || []).filter((i) => i.id !== claimed.id)]);
      toast({ variant: "success", title: t("miniapp.sandbox.tapped", { label: terminal.label }) });
    } catch (err) {
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    } finally {
      setBusy(null);
    }
  }

  const tappable = (terminals || []).filter((terminal) => terminal.status === "active");

  if (error && !items) return <MiniappState error={error} onRetry={() => void load()} feature />;

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex items-start gap-3">
          <IconChip tone="accent">
            <FlaskConical />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.test_payments.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.test_payments.subtitle")}</p>
          </div>
        </div>
        <Alert variant="info" title={t("miniapp.test_payments.amounts_title")}>
          <ul className="mt-1 space-y-0.5 text-sm">
            <li>{t("miniapp.test_payments.amount_01")}</li>
            <li>{t("miniapp.test_payments.amount_02")}</li>
            <li>{t("miniapp.test_payments.amount_other")}</li>
          </ul>
        </Alert>
        {!payments ? <Alert variant="warning">{t("miniapp.test_payments.no_scope")}</Alert> : null}
        {manage ? (
          <form className="space-y-3" onSubmit={(event) => void create(event)} noValidate>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("miniapp.test_payments.samples")}>
              {SAMPLES.map((sample) => (
                <Button
                  key={sample}
                  type="button"
                  size="sm"
                  variant={parsed === sample ? "secondary" : "outline"}
                  onClick={() => setAmount(String(sample))}
                >
                  {formatMoney(sample)} · {t(`miniapp.test_payments.outcome_${testOutcome(sample)}`)}
                </Button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Input
                label={t("miniapp.test_payments.amount")}
                inputMode="numeric"
                className="[&_input]:tabular"
                suffix="₮"
                value={amount}
                error={fieldError.amount}
                helperText={
                  amountOk(parsed)
                    ? t("miniapp.test_payments.will", { outcome: t(`miniapp.test_payments.outcome_${testOutcome(parsed, capture)}`) })
                    : undefined
                }
                onChange={(event) => {
                  setAmount(event.target.value);
                  setFieldError((current) => ({ ...current, amount: undefined }));
                }}
              />
              <Input
                label={t("miniapp.test_payments.description")}
                maxLength={DESCRIPTION_MAX}
                value={description}
                error={fieldError.description}
                onChange={(event) => {
                  setDescription(event.target.value);
                  setFieldError((current) => ({ ...current, description: undefined }));
                }}
              />
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">{t("miniapp.test_payments.capture")}</p>
                <Select value={capture} onValueChange={(value) => setCapture(value as CaptureMethod)}>
                  <SelectTrigger aria-label={t("miniapp.test_payments.capture")} />
                  <SelectContent>
                    <SelectItem value="automatic">{t("miniapp.test_payments.capture_automatic")}</SelectItem>
                    <SelectItem value="manual">{t("miniapp.test_payments.capture_manual")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">{t("miniapp.sandbox.presentment")}</p>
                <Select value={presentment} onValueChange={(value) => setPresentment(value as Presentment)}>
                  <SelectTrigger aria-label={t("miniapp.sandbox.presentment")} />
                  <SelectContent>
                    {PRESENTMENTS.map((value) => (
                      <SelectItem key={value} value={value}>
                        {t(`miniapp.sandbox.presentment_${value}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            {presentment === "terminal" ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">{t("miniapp.sandbox.terminal")}</p>
                {terminals && terminals.length === 0 ? (
                  <Alert variant="info">{t("miniapp.sandbox.no_terminals")}</Alert>
                ) : (
                  <Select value={terminalId} onValueChange={setTerminalId}>
                    <SelectTrigger aria-label={t("miniapp.sandbox.terminal")} placeholder={t("miniapp.sandbox.pick_terminal")} />
                    <SelectContent>
                      {(terminals || [])
                        .filter((terminal) => terminal.status === "active")
                        .map((terminal) => (
                          <SelectItem key={terminal.id} value={terminal.id}>
                            {terminal.label} · {terminal.code}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                )}
                {fieldError.terminal_id ? <p className="text-xs text-danger">{fieldError.terminal_id}</p> : null}
              </div>
            ) : null}
            {presentment === "redirect" ? (
              <Input
                label={t("miniapp.sandbox.return_url")}
                type="url"
                className="[&_input]:font-mono"
                placeholder="https://shop.example.mn/thanks"
                value={returnUrl}
                error={fieldError.return_url}
                helperText={t("miniapp.sandbox.return_url_hint")}
                onChange={(event) => setReturnUrl(event.target.value)}
              />
            ) : null}
            {presentment !== "app" ? <p className="text-xs text-muted">{t("miniapp.sandbox.claimless_hint")}</p> : null}
            {formError ? (
              <Alert variant="danger" live>
                {formError}
              </Alert>
            ) : null}
            <Button type="submit" variant="primary" leadingIcon={<CreditCard aria-hidden />} loading={creating}>
              {t("miniapp.test_payments.create")}
            </Button>
          </form>
        ) : null}
      </Card>

      {simulate && tappable.length > 0 ? (
        <Card padding="lg" {...appearing(1, "space-y-3")}>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.sandbox.tap_title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.sandbox.tap_body")}</p>
          </div>
          <ul className="divide-y divide-line rounded-lg border border-line">
            {tappable.map((terminal) => (
              <li key={terminal.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-foreground">{terminal.label}</span>
                  <span className="block truncate font-mono text-xs text-muted">
                    {terminal.code}
                    {terminal.location ? ` · ${terminal.location}` : ""}
                  </span>
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  leadingIcon={<Hand aria-hidden />}
                  loading={busy === `tap:${terminal.id}`}
                  onClick={() => void tap(terminal)}
                  aria-label={t("miniapp.sandbox.tap_for", { label: terminal.label })}
                >
                  {t("miniapp.sandbox.tap")}
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Card padding="none" {...appearing(2)}>
        <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
          <h2 className="min-w-0 flex-1 text-sm font-semibold text-foreground">{t("miniapp.test_payments.list_title")}</h2>
          {simulate ? (
            <div className="w-full sm:w-64">
              <Select value={tester} onValueChange={setTester} onOpenChange={(open) => open && loadTesters()}>
                <SelectTrigger aria-label={t("miniapp.sandbox.as_tester")} />
                <SelectContent>
                  <SelectItem value={ME}>{t("miniapp.sandbox.as_me")}</SelectItem>
                  {testers.map((user) => (
                    <SelectItem key={user.user_id} value={user.user_id}>
                      {user.name || user.email || t("miniapp.sandbox.tester_unnamed")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>
        {!items ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <EmptyState className="py-12" icon={<CreditCard />} title={t("miniapp.test_payments.empty")} />
        ) : (
          <ul className="divide-y divide-line">
            {items.map((intent, i) => (
              <IntentRow
                key={intent.id}
                intent={intent}
                index={i}
                manage={manage}
                simulate={simulate}
                busy={busy}
                payUrl={payUrls[intent.id]}
                onRun={(action) => void run(intent, action)}
                onShowQr={() => payUrls[intent.id] && setQr({ id: intent.id, url: payUrls[intent.id] })}
              />
            ))}
          </ul>
        )}
        {items && next ? (
          <div className="border-t border-line p-3 text-center">
            <Button
              variant="ghost"
              size="sm"
              loading={loadingMore}
              onClick={() => {
                setLoadingMore(true);
                void load(next).finally(() => setLoadingMore(false));
              }}
            >
              {t("miniapp.action.load_more")}
            </Button>
          </div>
        ) : null}
      </Card>

      <PayUrlSheet shown={qr} onClose={() => setQr(null)} />
    </div>
  );
}

function IntentRow({
  intent,
  index,
  manage,
  simulate,
  busy,
  payUrl,
  onRun,
  onShowQr,
}: {
  intent: PaymentIntent;
  index: number;
  manage: boolean;
  simulate: boolean;
  busy: string | null;
  payUrl?: string;
  onRun: (action: SimulateAction | "confirm_app") => void;
  onShowQr: () => void;
}) {
  const { t } = useI18n();
  const anim = appear(index % 20);
  const claimless = !!intent.presentment && intent.presentment !== "app";
  // An app intent is the developer's own to pay; an expired one still looks
  // payable until confirmed, and the 409 that answers carries it as expired.
  const payable = !claimless && PAYABLE.includes(intent.status);
  const can = simulate ? simulations(intent) : [];
  const loading = (action: string) => busy === `${intent.id}:${action}`;
  return (
    <li className={cn("flex flex-wrap items-center gap-3 px-4 py-3", anim.className)} style={anim.style}>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="tabular text-sm font-semibold text-foreground">{formatMoney(intent.amount, intent.currency)}</span>
          <Badge variant="subtle" tone={INTENT_TONE[intent.status] ?? "neutral"} dot>
            {t(`miniapp.intent_status.${intent.status}`)}
          </Badge>
          {intent.capture_method === "manual" ? <Badge variant="outline">{t("miniapp.test_payments.capture_manual")}</Badge> : null}
          {claimless ? <Badge variant="outline">{t(`miniapp.sandbox.presentment_${intent.presentment}`)}</Badge> : null}
          {claimless && intent.claimed_at ? (
            <Badge variant="outline" tone="info">
              {t("miniapp.sandbox.claimed")}
            </Badge>
          ) : null}
        </p>
        <p className="truncate text-sm text-foreground">{intent.description}</p>
        <p className="truncate text-xs text-muted">
          <span className="font-mono">{intent.id}</span> · <time dateTime={intent.created_at}>{formatMoment(intent.created_at)}</time>
          {intent.failure_code ? ` · ${intent.failure_code}` : ""}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {payUrl ? (
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<QrCode aria-hidden />}
            onClick={onShowQr}
            aria-label={t("miniapp.sandbox.show_qr_for", { id: intent.id })}
          >
            {t("miniapp.sandbox.show_qr")}
          </Button>
        ) : null}
        {manage && payable ? (
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<CheckCircle2 aria-hidden />}
            loading={loading("confirm_app")}
            onClick={() => onRun("confirm_app")}
            aria-label={t("miniapp.test_payments.confirm_for", { id: intent.id })}
          >
            {t("miniapp.test_payments.confirm")}
          </Button>
        ) : null}
        {can.includes("claim") ? (
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<Hand aria-hidden />}
            loading={loading("claim")}
            onClick={() => onRun("claim")}
            aria-label={t("miniapp.sandbox.claim_for", { id: intent.id })}
          >
            {t("miniapp.sandbox.claim")}
          </Button>
        ) : null}
        {can.includes("confirm") && claimless ? (
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<CheckCircle2 aria-hidden />}
            loading={loading("confirm")}
            onClick={() => onRun("confirm")}
            aria-label={t("miniapp.sandbox.confirm_for", { id: intent.id })}
          >
            {t("miniapp.sandbox.confirm")}
          </Button>
        ) : null}
        {can.includes("decline") ? (
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<XCircle aria-hidden />}
            loading={loading("decline")}
            onClick={() => onRun("decline")}
            aria-label={t("miniapp.sandbox.decline_for", { id: intent.id })}
          >
            {t("miniapp.sandbox.decline")}
          </Button>
        ) : null}
        {can.includes("expire") ? (
          <Button
            variant="ghost"
            size="sm"
            leadingIcon={<Clock aria-hidden />}
            loading={loading("expire")}
            onClick={() => onRun("expire")}
            aria-label={t("miniapp.sandbox.expire_for", { id: intent.id })}
          >
            {t("miniapp.sandbox.expire")}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/**
 * A claimless test intent's link as a QR: a tester's phone (Gerege App, a
 * test user of this app) opens it as a person would. The link is once-only and
 * belongs to the first phone that claims it.
 */
function PayUrlSheet({ shown, onClose }: { shown: { id: string; url: string } | null; onClose: () => void }) {
  const { t } = useI18n();
  const [last, setLast] = useState(shown);
  if (shown && shown !== last) setLast(shown);
  return (
    <StackedSheet open={!!shown} onOpenChange={(open) => !open && onClose()} title={t("miniapp.sandbox.qr_title")} description={last?.id}>
      {last ? (
        <>
          {/* Drawn as the pay page draws its own (src/features/pay/pay-link.tsx): the library paints its own light ground. */}
          <div className="grid place-items-center rounded-xl border border-line bg-surface p-4" data-testid="sandbox-qr">
            <QRCodeSVG value={last.url} size={208} marginSize={1} title={t("miniapp.sandbox.qr_title")} />
          </div>
          <p className="text-xs text-muted">{t("miniapp.sandbox.qr_hint")}</p>
          <CopyField label="pay_url" value={last.url} copyLabel={t("miniapp.sandbox.copy_pay_url")} />
        </>
      ) : null}
    </StackedSheet>
  );
}
