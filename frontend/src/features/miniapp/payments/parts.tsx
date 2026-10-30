"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Badge, Button, EmptyState, Input, Select, SelectContent, SelectItem, SelectTrigger, cn } from "@gerege-systems/ui";
import { Globe, LockKeyhole, QrCode, Smartphone, Store } from "lucide-react";
import type { DictionaryKey } from "@/shared/i18n";
import { useI18n } from "@/shared/i18n";
import { errorStatus } from "@/shared/api/error";
import { formatMoment, formatMoney } from "@/shared/datetime";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import type { IntentStatus, Presentment, RefundStatus } from "@/features/miniapp/api/miniapp-payments";
import { RANGE_PRESETS, lastDays, presetOf, rangeError, type DateRange } from "../analytics";
import { codeOf, describeMiniappError } from "../form";
import { MiniappState } from "../parts";
import { REFUND_TONE, STATUS_TONE, actorKind } from "./model";

type Translate = (key: DictionaryKey, vars?: Record<string, string | number>) => string;

// Refusals of the money routes, by code, in the reader's language. Anything
// not here is the mini app console's own list (describeMiniappError), and
// after that the platform's.
const BY_CODE: Record<string, DictionaryKey> = {
  not_capturable: "miniapp.payments.refusal.not_capturable",
  not_cancelable: "miniapp.payments.refusal.not_cancelable",
  not_unclaimable: "miniapp.payments.refusal.not_unclaimable",
  not_refundable: "miniapp.payments.refusal.not_refundable",
  refund_window_expired: "miniapp.payments.refusal.refund_window_expired",
  idempotency_conflict: "miniapp.payments.refusal.idempotency_conflict",
  idempotency_key_required: "miniapp.payments.refusal.idempotency_key_required",
  fresh_sign_in_required: "miniapp.payments.refusal.fresh_sign_in_required",
  fresh_sign_in_unavailable: "miniapp.payments.refusal.fresh_sign_in_unavailable",
  permission_required: "miniapp.payments.refusal.permission_required",
  terminal_busy: "miniapp.payments.refusal.terminal_busy",
  payment_failed: "miniapp.payments.refusal.payment_failed",
  core_unavailable: "miniapp.payments.refusal.core_unavailable",
  payments_unavailable: "miniapp.payments.refusal.payments_unavailable",
  dashboard_unavailable: "miniapp.payments.refusal.dashboard_unavailable",
  pay_url_unavailable: "miniapp.payments.refusal.pay_url_unavailable",
  statement_too_large: "miniapp.payments.refusal.statement_too_large",
  invalid_range: "miniapp.payments.refusal.invalid_range",
  merchant_unavailable: "miniapp.payments.refusal.merchant_unavailable",
  in_progress: "miniapp.payments.refusal.in_progress",
};

/** What a failed money request says on screen. */
export function describePaymentError(err: unknown, t: Translate): string {
  const code = codeOf(err);
  if (code && BY_CODE[code]) return t(BY_CODE[code]);
  return describeMiniappError(err, t);
}

/**
 * The first request's failure. A 403 that names a permission is the member's
 * role, not a fault: it says which one, and that an administrator grants it.
 */
export function PaymentsState({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  if (errorStatus(error) === 403 && codeOf(error) === "permission_required") {
    const permission = (error as { body?: { permission?: unknown } } | null)?.body?.permission;
    return <NoPermission permission={typeof permission === "string" ? permission : undefined} />;
  }
  return <MiniappState error={error} onRetry={onRetry} feature />;
}

/** A section the member's roles do not reach (§4.0 ²: the server checks; this says why). */
export function NoPermission({ permission }: { permission?: string }) {
  const { t } = useI18n();
  return (
    <EmptyState
      className="motion-appear rounded-xl border border-line bg-surface py-16"
      icon={<LockKeyhole />}
      title={t("miniapp.payments.no_permission_title")}
      description={permission ? t("miniapp.payments.no_permission_body", { permission }) : t("miniapp.payments.no_permission_generic")}
    />
  );
}

export function PaymentStatus({ status }: { status: IntentStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant="subtle" tone={STATUS_TONE[status] ?? "neutral"} dot>
      {t(`miniapp.intent_status.${status}`)}
    </Badge>
  );
}

export function RefundStatusBadge({ status }: { status: RefundStatus }) {
  const { t } = useI18n();
  return (
    <Badge variant="subtle" tone={REFUND_TONE[status] ?? "neutral"} dot>
      {t(`miniapp.payments.refund_status.${status}`)}
    </Badge>
  );
}

const PRESENTMENT_ICON: Record<Presentment, typeof Smartphone> = {
  app: Smartphone,
  qr: QrCode,
  redirect: Globe,
  terminal: Store,
};

/** How the person reached the payment: inside a mini app, a QR, a pay page, a terminal. */
export function PresentmentLabel({ presentment, iconOnly }: { presentment: Presentment; iconOnly?: boolean }) {
  const { t } = useI18n();
  const Icon = PRESENTMENT_ICON[presentment] ?? Smartphone;
  const label = t(`miniapp.payments.presentment.${presentment}`);
  return (
    <span className="inline-flex items-center gap-1.5 text-muted" title={label}>
      <Icon className="size-4 shrink-0" aria-hidden />
      {iconOnly ? <span className="sr-only">{label}</span> : <span className="text-xs">{label}</span>}
    </span>
  );
}

/** An amount in whole tögrög, in the reader's number format. */
export function Money({ amount, className, signed }: { amount: number; className?: string; signed?: boolean }) {
  const text = formatMoney(amount);
  return <span className={cn("tabular whitespace-nowrap", className)}>{signed && amount > 0 ? `+${text}` : text}</span>;
}

/** A moment in Ulaanbaatar, with the exact instant on hover (§4.0). */
export function Moment({ at, className }: { at: string | null | undefined; className?: string }) {
  if (!at) return <span className={className}>—</span>;
  return (
    <time dateTime={at} title={at} className={cn("tabular whitespace-nowrap", className)}>
      {formatMoment(at)}
    </time>
  );
}

/** Who an entry names, in words: the app, the person (never who), a job, a member — or "you". */
export function ActorLabel({ actor, me }: { actor: string | null | undefined; me?: string | null }) {
  const { t } = useI18n();
  return <>{t(`miniapp.payments.actor.${actorKind(actor, me)}`)}</>;
}

/** One app of the organisation, or all of them (value ""). */
export function AppPicker({
  apps,
  value,
  onChange,
  allowAll = true,
  label,
}: {
  apps: readonly DevApp[];
  value: string;
  onChange: (id: string) => void;
  allowAll?: boolean;
  label?: string;
}) {
  const { t } = useI18n();
  const name = label ?? t("miniapp.payments.filter.app");
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-foreground">{name}</p>
      <Select value={value || "__all"} onValueChange={(next) => onChange(next === "__all" ? "" : next)}>
        <SelectTrigger aria-label={name} placeholder={t("miniapp.payments.filter.pick_app")} />
        <SelectContent>
          {allowAll ? <SelectItem value="__all">{t("miniapp.payments.filter.all_apps")}</SelectItem> : null}
          {apps.map((app) => (
            <SelectItem key={app.id} value={app.id}>
              {app.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * A range of Ulaanbaatar dates (≤ 366 days): presets of the last N days, or
 * two dates. A date being typed is held here and handed up only once the
 * module would answer it.
 */
export function RangeFields({ range, onRange }: { range: DateRange; onRange: (range: DateRange) => void }) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<DateRange>(range);
  const [seen, setSeen] = useState(range);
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
    </div>
  );
}

/** Saves a downloaded file under the server's name without leaking the object URL. */
export function saveFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
