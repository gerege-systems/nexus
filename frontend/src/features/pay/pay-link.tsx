"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

/**
 * The public page behind a «pay with the app» link (/pay/<token>) and a
 * terminal's sticker (/pay/t/<code>).
 *
 * The link is the app's: with the app installed iOS never shows this page —
 * the associated domain (app/.well-known/apple-app-site-association) hands
 * /pay/* to it. So whoever reads this is on a computer, or on a phone without
 * the app, or in a browser that opened the link itself.
 *
 *  - On a computer: who is asking for how much, where, and a QR of this same
 *    address for the phone's camera; the page keeps looking until the payment
 *    is paid or over, so the till can see it happen.
 *  - On a phone: the same facts and a button that opens this address in the
 *    app, plus the App Store when the deployment names one
 *    (BRAND_IOS_APP_URL).
 *
 * Nothing personal: the module's public answer has no description, reference
 * or payer, and this page asks for nothing else. No session either — the
 * request goes without a cookie (src/features/miniapp/api/miniapp-pay.ts).
 */

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, MapPin, RefreshCw, Smartphone, Store, XCircle } from "lucide-react";
import { Alert, Badge, Button, Card, Spinner } from "@gerege-systems/ui";

import { PAY_NOT_FOUND, payApi, type PublicPayment, type PublicTerminal } from "@/features/miniapp/api/miniapp-pay";
import { useBrand } from "@/shared/brand-context";
import { formatMoment, formatMoney } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
// The pages' words, registered here — in the client module that renders them —
// rather than from app/pay/layout.tsx, a server component (see there).
import "@/shared/i18n/apps/pay";
import {
  canonicalPayURL,
  keepsPolling,
  nextDelay,
  normaliseCode,
  phaseOf,
  phoneUserAgent,
  safeIcon,
  validToken,
  type PayPhase,
} from "./pay-state";

// Drawn only once there is a payment to draw, like the eID card's QR
// (src/features/auth/eid-login.tsx): the library is not in the page's first chunk.
const QRCodeSVG = dynamic(() => import("qrcode.react").then((m) => m.QRCodeSVG), { ssr: false });

export type PayLinkProps = { link: { token: string } | { code: string } };

type Loaded =
  | { state: "loading" }
  | { state: "not_found" }
  | { state: "error" }
  | { state: "payment"; payment: PublicPayment }
  | { state: "terminal"; terminal: PublicTerminal };

export default function PayLink({ link }: PayLinkProps) {
  const { t } = useI18n();
  const brand = useBrand();
  const token = "token" in link ? link.token : undefined;
  const code = "code" in link ? normaliseCode(link.code) : undefined;
  const valid = token !== undefined ? validToken(token) : code !== null;
  const [loaded, setLoaded] = useState<Loaded>(valid ? { state: "loading" } : { state: "not_found" });
  const [phone, setPhone] = useState(false);
  const [origin, setOrigin] = useState("");
  const [attempt, setAttempt] = useState(0);
  const failures = useRef(0);

  useEffect(() => {
    setPhone(phoneUserAgent(navigator.userAgent));
    setOrigin(window.location.origin);
  }, []);

  // One look at a time, then a pause; never an interval, which stacks requests
  // behind a slow answer. Paused while the tab is hidden: a till left on
  // another tab should not keep the module's public budget busy.
  useEffect(() => {
    if (!valid) return;
    let stopped = false;
    // busy: a look is in flight; done: the payment is over and nothing more
    // will change, so a tab coming back into view asks nothing.
    let busy = false;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let control: AbortController | undefined;

    const schedule = (ms: number) => {
      if (stopped) return;
      timer = setTimeout(look, ms);
    };
    async function look() {
      if (stopped || busy) return;
      if (document.visibilityState === "hidden") return; // resumed by the listener below
      busy = true;
      control = new AbortController();
      try {
        const answer = token !== undefined ? await payApi.payment(token, control.signal) : await payApi.terminal(code!, control.signal);
        if (stopped) return;
        failures.current = 0;
        if (answer === PAY_NOT_FOUND) {
          done = true;
          setLoaded({ state: "not_found" });
          return;
        }
        if (answer.object === "terminal") {
          setLoaded({ state: "terminal", terminal: answer });
          schedule(nextDelay(0)); // a new basket can appear at any time
          return;
        }
        setLoaded({ state: "payment", payment: answer });
        if (keepsPolling(phaseOf(answer))) schedule(nextDelay(0));
        else done = true;
      } catch (err) {
        if (stopped || (err as { name?: string } | null)?.name === "AbortError") return;
        failures.current += 1;
        // The first answer failing is a page with nothing on it: say so and
        // offer the button. A later one keeps what is on screen and backs off.
        setLoaded((current) => (current.state === "loading" ? { state: "error" } : current));
        schedule(nextDelay(failures.current));
      } finally {
        busy = false;
      }
    }
    const onVisible = () => {
      if (document.visibilityState === "visible" && !stopped && !done && !busy) {
        clearTimeout(timer);
        void look();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    void look();
    return () => {
      stopped = true;
      clearTimeout(timer);
      control?.abort();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [valid, token, code, attempt]);

  const retry = useCallback(() => {
    failures.current = 0;
    setLoaded({ state: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  const url = origin && valid ? canonicalPayURL(origin, token !== undefined ? { token } : { code: code! }) : "";

  return (
    <main className="min-h-dvh bg-surface-2 px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        {loaded.state === "loading" ? (
          <div className="flex justify-center py-20" aria-live="polite">
            <Spinner decorative />
            <span className="sr-only">{t("pay.state.loading")}</span>
          </div>
        ) : loaded.state === "not_found" ? (
          <Card padding="none" className="space-y-2 p-6 text-center">
            <XCircle className="mx-auto size-10 text-muted" aria-hidden />
            <h1 className="text-lg font-semibold text-foreground">{t("pay.state.not_found")}</h1>
            <p className="text-sm text-muted">{t("pay.state.not_found_hint")}</p>
          </Card>
        ) : loaded.state === "error" ? (
          <Alert variant="danger">
            <div className="flex items-center justify-between gap-3">
              <span>{t("pay.state.error")}</span>
              <Button size="sm" variant="outline" onClick={retry}>
                <RefreshCw aria-hidden /> {t("pay.action.retry")}
              </Button>
            </div>
          </Alert>
        ) : (
          <Card padding="none" className="space-y-6 p-6">
            <Merchant
              eyebrow={t(loaded.state === "terminal" ? "pay.view.terminal_eyebrow" : "pay.view.eyebrow")}
              name={(loaded.state === "terminal" ? loaded.terminal.merchant : loaded.payment.merchant).name}
              icon={safeIcon((loaded.state === "terminal" ? loaded.terminal.merchant : loaded.payment.merchant).icon_url)}
              place={loaded.state === "terminal" ? loaded.terminal.terminal : loaded.payment.terminal}
            />
            {loaded.state === "payment" ? (
              <Payment payment={loaded.payment} />
            ) : loaded.terminal.pending ? (
              <Payment payment={loaded.terminal.pending} />
            ) : (
              <div className="space-y-1 rounded-lg bg-surface-2 p-4 text-center" aria-live="polite">
                <Clock className="mx-auto size-6 text-muted" aria-hidden />
                <p className="font-medium text-foreground">{t("pay.state.waiting")}</p>
                <p className="text-sm text-muted">{t("pay.state.waiting_hint")}</p>
              </div>
            )}
            {url && showsHandoff(loaded) ? (
              phone ? (
                <div className="space-y-3">
                  <Button asChild size="xl" className="w-full">
                    <a href={url}>
                      <Smartphone aria-hidden /> {t("pay.action.open_app", { brand: brand.name })}
                    </a>
                  </Button>
                  {brand.iosAppUrl ? (
                    <Button asChild size="lg" variant="outline" className="w-full">
                      <a href={brand.iosAppUrl} rel="noopener">
                        {t("pay.action.get_app")}
                      </a>
                    </Button>
                  ) : null}
                  <p className="text-center text-xs text-muted">{t("pay.view.phone_hint")}</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3">
                  <div className="rounded-lg bg-surface p-3" data-testid="pay-qr">
                    <QRCodeSVG value={url} size={208} marginSize={1} title={t("pay.view.scan")} />
                  </div>
                  <p className="font-medium text-foreground">{t("pay.view.scan")}</p>
                  <p className="text-center text-sm text-muted">{t("pay.view.scan_hint", { brand: brand.name })}</p>
                </div>
              )
            ) : null}
          </Card>
        )}
      </div>
    </main>
  );
}

/** A QR or an «open in the app» button only while there is something to pay. */
function showsHandoff(loaded: Loaded): boolean {
  if (loaded.state === "terminal") return true;
  return loaded.state === "payment" && phaseOf(loaded.payment) === "open";
}

function Merchant({ eyebrow, name, icon, place }: { eyebrow: string; name: string; icon: string; place: PublicPayment["terminal"] }) {
  return (
    <header className="flex items-center gap-4">
      {icon ? (
        // A merchant's own address; next/image would need it allowlisted.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={icon} alt="" width={48} height={48} className="size-12 rounded-xl object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex size-12 items-center justify-center rounded-xl bg-surface-2 text-muted">
          <Store className="size-6" aria-hidden />
        </span>
      )}
      <div className="min-w-0 space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-wide text-accent">{eyebrow}</p>
        <h1 className="truncate text-xl font-semibold text-foreground">{name}</h1>
        {place && (place.label || place.location) ? (
          <p className="flex items-center gap-1 text-sm text-muted">
            <MapPin className="size-3.5 shrink-0" aria-hidden />
            <span className="truncate">{[place.label, place.location].filter(Boolean).join(" · ")}</span>
          </p>
        ) : null}
      </div>
    </header>
  );
}

const PHASE_TONE: Record<PayPhase, "info" | "warning" | "success" | "neutral" | "danger"> = {
  open: "info",
  confirming: "warning",
  paid: "success",
  ended: "neutral",
  failed: "danger",
};

function Payment({ payment }: { payment: PublicPayment }) {
  const { t } = useI18n();
  const phase = phaseOf(payment);
  return (
    <section className="space-y-3 text-center" aria-live="polite">
      <p className="text-4xl font-semibold tabular text-foreground">{formatMoney(payment.amount, payment.currency)}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Badge
          variant="subtle"
          tone={PHASE_TONE[phase]}
          icon={phase === "paid" ? <CheckCircle2 className="size-3" aria-hidden /> : undefined}
        >
          {t(`pay.state.${phase}`)}
        </Badge>
        {!payment.livemode ? (
          <Badge variant="subtle" tone="warning">
            {t("pay.badge.test")}
          </Badge>
        ) : null}
      </div>
      {phase === "confirming" ? <p className="text-sm text-muted">{t("pay.state.confirming_hint")}</p> : null}
      {phase === "open" && payment.expires_at ? (
        <p className="text-xs text-muted">
          {t("pay.field.expires")}: {formatMoment(payment.expires_at)}
        </p>
      ) : null}
    </section>
  );
}
