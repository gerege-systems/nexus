"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Badge, Button, cn, toast } from "@gerege-systems/ui";
import { CheckCircle2, ExternalLink, Lock, Mail, Rocket, ShieldCheck, Unplug, UserRound, Wallet } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { miniappApi, type PublicApp } from "@/features/miniapp/api/miniapp";
import { StackedSheet } from "@/shared/motion";
import { AppIcon, Row } from "../parts";
import { ConfirmSheet } from "../sheets";
import { codeOf, describeMiniappError } from "../form";
import { pendingConsent, release, reserveWindow, sendTo } from "./launch";

const SCOPE_ICON: Record<string, typeof UserRound> = {
  "profile.basic": UserRound,
  "profile.email": Mail,
  payments: Wallet,
};

/**
 * One mini app, as a person decides whether to open it: who made it, what it
 * will learn, and the pages to read first. "Open" goes straight through when
 * the person has already agreed to everything; otherwise the consent sheet
 * stacks over this one and lists exactly what will be shared, and agreeing
 * opens the app in the same tap.
 */
export function AppSheet({ app, onClose, onChange }: { app: PublicApp | null; onClose: () => void; onChange: (app: PublicApp) => void }) {
  const { t } = useI18n();
  // The last app shown, so the sheet keeps its content while it slides out.
  const [shown, setShown] = useState<PublicApp | null>(app);
  if (app && app !== shown) setShown(app);
  const [consent, setConsent] = useState<string[] | null>(null);
  const [launching, setLaunching] = useState(false);
  const [fallback, setFallback] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [disconnecting, setDisconnecting] = useState(false);

  function close() {
    setFallback(null);
    setError("");
    setConsent(null);
    onClose();
  }

  /** Opens the app; `grant` first records the person's yes to those scopes. Runs inside the click. */
  async function go(target: PublicApp, grant: string[] | null) {
    const reserved = reserveWindow();
    setLaunching(true);
    setError("");
    setFallback(null);
    try {
      let current = target;
      if (grant && grant.length > 0) {
        const granted = await miniappApi.consent(target.slug, grant);
        current = { ...target, connected: true, granted_scopes: granted.granted_scopes };
        onChange(current);
      }
      const launch = await miniappApi.launch(target.slug);
      if (!current.connected)
        onChange({
          ...current,
          connected: true,
          granted_scopes: current.granted_scopes.length
            ? current.granted_scopes
            : current.scopes.filter((s) => !current.consent_scopes.includes(s)),
        });
      setConsent(null);
      if (!sendTo(reserved, launch.url)) setFallback(launch.url);
    } catch (err) {
      release(reserved);
      if (codeOf(err) === "consent_required") {
        // The registry changed under the list, or the consent lapsed: ask
        // for exactly what the server says is missing.
        const scopes = (err as { body?: { scopes?: unknown } }).body?.scopes;
        setConsent(Array.isArray(scopes) ? (scopes as string[]) : pendingConsent(target));
      } else {
        setError(describeMiniappError(err, t));
      }
    } finally {
      setLaunching(false);
    }
  }

  function open() {
    if (!shown) return;
    const pending = pendingConsent(shown);
    if (pending.length > 0) setConsent(pending);
    else void go(shown, null);
  }

  async function disconnect() {
    if (!shown) return;
    await miniappApi.disconnect(shown.slug);
    onChange({ ...shown, connected: false, granted_scopes: [] });
    toast({ variant: "success", title: t("miniapp.person.disconnected", { name: shown.name }) });
  }

  const maintenance = shown?.status === "maintenance";

  return (
    <>
      <StackedSheet
        open={!!app}
        onOpenChange={(next) => !next && close()}
        title={
          shown ? (
            <span className="flex items-center gap-3">
              <AppIcon name={shown.name} iconUrl={shown.icon_url} accent={shown.accent_color} size={48} />
              <span className="min-w-0">
                <span className="block truncate">{shown.name}</span>
                <span className="block truncate text-xs font-normal text-muted">
                  {shown.developer_name || t(`miniapp.category.${shown.category}`)}
                </span>
              </span>
            </span>
          ) : (
            ""
          )
        }
        description={shown?.subtitle || undefined}
        footer={
          shown ? (
            <div className="flex w-full flex-col gap-2">
              <Button
                variant="primary"
                className="w-full"
                leadingIcon={<Rocket aria-hidden />}
                loading={launching}
                disabled={maintenance}
                onClick={open}
              >
                {maintenance ? t("miniapp.status.maintenance") : t("miniapp.person.open", { name: shown.name })}
              </Button>
              {shown.connected ? (
                <Button variant="ghost" className="w-full" leadingIcon={<Unplug aria-hidden />} onClick={() => setDisconnecting(true)}>
                  {t("miniapp.person.disconnect")}
                </Button>
              ) : null}
            </div>
          ) : undefined
        }
      >
        {shown ? (
          <>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="outline">{t(`miniapp.category.${shown.category}`)}</Badge>
              {shown.testing ? (
                <Badge variant="subtle" tone="info">
                  {t("miniapp.person.testing")}
                </Badge>
              ) : null}
              {shown.connected ? (
                <Badge variant="subtle" tone="success" dot>
                  {t("miniapp.person.connected")}
                </Badge>
              ) : null}
            </div>
            {shown.testing ? <Alert variant="info">{t("miniapp.person.testing_body")}</Alert> : null}
            {maintenance ? <Alert variant="warning">{t("miniapp.refusal.maintenance")}</Alert> : null}

            <section className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{t("miniapp.person.learns_title")}</h3>
              <ScopeList app={shown} />
            </section>

            {shown.privacy_url || shown.terms_url || shown.support_url ? (
              <dl className="divide-y divide-line rounded-lg border border-line text-sm">
                {(["privacy_url", "terms_url", "support_url"] as const).map((field) =>
                  shown[field] ? (
                    <Row key={field} label={t(`miniapp.field.${field}`)}>
                      <a
                        href={shown[field]!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-accent hover:underline"
                      >
                        {t("miniapp.person.read")}
                        <ExternalLink className="size-3" aria-hidden />
                      </a>
                    </Row>
                  ) : null,
                )}
              </dl>
            ) : null}

            {fallback ? (
              <Alert variant="info" live title={t("miniapp.person.blocked_title")}>
                <p>{t("miniapp.person.blocked_body")}</p>
                <a
                  href={fallback}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1 font-medium text-accent hover:underline"
                  onClick={() => setFallback(null)}
                >
                  {t("miniapp.person.open", { name: shown.name })}
                  <ExternalLink className="size-3" aria-hidden />
                </a>
              </Alert>
            ) : null}
            {error ? (
              <Alert variant="danger" live>
                {error}
              </Alert>
            ) : null}
          </>
        ) : null}
      </StackedSheet>

      <StackedSheet
        open={!!app && consent !== null}
        onOpenChange={(next) => !next && setConsent(null)}
        title={shown ? t("miniapp.consent.title", { name: shown.name }) : ""}
        description={t("miniapp.consent.subtitle")}
        footer={
          <div className="flex w-full gap-2">
            <Button variant="outline" className="flex-1" disabled={launching} onClick={() => setConsent(null)}>
              {t("miniapp.consent.not_now")}
            </Button>
            <Button variant="primary" className="flex-1" loading={launching} onClick={() => shown && consent && void go(shown, consent)}>
              {t("miniapp.consent.allow")}
            </Button>
          </div>
        }
      >
        {shown && consent ? (
          <>
            <ul className="space-y-2">
              {consent.map((scope) => {
                const Icon = SCOPE_ICON[scope] ?? ShieldCheck;
                return (
                  <li key={scope} className="flex items-start gap-3 rounded-lg border border-accent bg-accent-soft p-3">
                    <span
                      aria-hidden
                      className="grid size-9 shrink-0 place-items-center rounded-full border border-[#c9d6ff] bg-surface text-accent dark:border-line"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">{t(`miniapp.consent_scope.${scope}`)}</span>
                      <span className="block text-xs text-muted">{t(`miniapp.consent_scope.${scope}_hint`)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="flex items-start gap-2 text-xs text-muted">
              <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {t("miniapp.consent.footnote", { name: shown.name })}
            </p>
            {error ? (
              <Alert variant="danger" live>
                {error}
              </Alert>
            ) : null}
          </>
        ) : null}
      </StackedSheet>

      <ConfirmSheet
        open={!!app && disconnecting}
        onOpenChange={setDisconnecting}
        title={shown ? t("miniapp.person.disconnect_title", { name: shown.name }) : ""}
        description={t("miniapp.person.disconnect_body")}
        confirmLabel={t("miniapp.person.disconnect")}
        destructive
        onConfirm={disconnect}
      />
    </>
  );
}

/** What the app will learn: each scope it declares, and whether it comes with opening or needs a yes. */
function ScopeList({ app }: { app: PublicApp }) {
  const { t } = useI18n();
  return (
    <ul className="divide-y divide-line rounded-lg border border-line">
      {app.scopes.map((scope) => {
        const Icon = SCOPE_ICON[scope] ?? ShieldCheck;
        const asks = app.consent_scopes.includes(scope);
        const granted = app.granted_scopes.includes(scope);
        return (
          <li key={scope} className="flex items-start gap-3 px-3 py-2.5">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-foreground">{t(`miniapp.consent_scope.${scope}`)}</span>
              <span className="block text-xs text-muted">{t(`miniapp.consent_scope.${scope}_hint`)}</span>
            </span>
            <span className={cn("shrink-0 text-xs", granted ? "text-success" : "text-muted")}>
              {granted ? (
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  {t("miniapp.person.shared")}
                </span>
              ) : asks ? (
                t("miniapp.person.asks")
              ) : (
                t("miniapp.person.automatic")
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
