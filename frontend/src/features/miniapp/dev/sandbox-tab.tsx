"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import { Alert, Button, Card } from "@gerege-systems/ui";
import { Send, Webhook } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { errorStatus } from "@/shared/api/error";
import type { DevApp } from "@/features/miniapp/api/miniapp";
import { miniappConsoleApi } from "@/features/miniapp/api/miniapp-console";
import { miniappEndpointsApi, type EndpointTestResult, type WebhookEndpoint } from "@/features/miniapp/api/miniapp-endpoints";
import { IconChip, appearing } from "../parts";
import { describeMiniappError } from "../form";
import { TestPaymentsTab } from "./test-payments-tab";
import { TestUsersTab } from "./test-users-tab";
import { TestModeBanner } from "./env-parts";

/**
 * The sandbox (docs/developer-platform.md §4.1, §5.7): everything a developer
 * needs to build against the platform with nobody's phone and no money —
 * test payments of every presentment and the person's side of them played
 * from here (TestPaymentsTab), a signed test event to each test endpoint, and
 * the organisation's members who may open the app while it is a draft
 * (TestUsersTab) and in whose name a simulation claims.
 */
export function SandboxTab({ app, manage, onGoTo }: { app: DevApp; manage: boolean; onGoTo?: (tab: "endpoints") => void }) {
  return (
    <div className="space-y-4">
      <TestModeBanner />
      <TestPaymentsTab app={app} manage={manage} />
      <WebhookTestCard app={app} manage={manage} onGoTo={onGoTo} />
      <TestUsersTab app={app} manage={manage} />
    </div>
  );
}

/**
 * A signed webhook.test to each test endpoint, through the same outbox and
 * signer as a real event. An older module has one webhook and one test route,
 * and is sent that instead.
 */
function WebhookTestCard({ app, manage, onGoTo }: { app: DevApp; manage: boolean; onGoTo?: (tab: "endpoints") => void }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const [endpoints, setEndpoints] = useState<WebhookEndpoint[] | null>(null);
  const [single, setSingle] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [result, setResult] = useState<{ id: string; ok: boolean; detail: string; error: string | null } | null>(null);
  const [failure, setFailure] = useState("");
  const mayTest = manage && (single || can("miniapp.develop"));

  const load = useCallback(async () => {
    try {
      const page = await miniappEndpointsApi.list(app.id, "test");
      setEndpoints(page.data || []);
    } catch (err) {
      if (errorStatus(err) === 404) setSingle(true);
      setEndpoints([]);
    }
  }, [app.id]);

  useEffect(() => {
    void load();
  }, [load]);

  function said(id: string, answer: Pick<EndpointTestResult, "ok" | "status_code" | "duration_ms" | "error">) {
    setResult({
      id,
      ok: answer.ok,
      detail: t("miniapp.deliveries.test_detail", { code: answer.status_code ?? "—", ms: answer.duration_ms }),
      error: answer.error,
    });
  }

  async function send(endpoint?: WebhookEndpoint) {
    const id = endpoint?.id ?? "app";
    setBusy(id);
    setFailure("");
    setResult(null);
    try {
      said(id, endpoint ? await miniappEndpointsApi.test(app.id, endpoint.id) : await miniappConsoleApi.webhookTest(app.id));
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setBusy(null);
    }
  }

  if (!endpoints) return null;
  const active = endpoints.filter((ep) => ep.status === "active");

  return (
    <Card padding="lg" {...appearing(3, "space-y-3")}>
      <div className="flex items-start gap-3">
        <IconChip tone="accent">
          <Webhook />
        </IconChip>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{t("miniapp.sandbox.webhook_title")}</h2>
          <p className="text-xs text-muted">{t("miniapp.sandbox.webhook_body")}</p>
        </div>
      </div>
      {single ? (
        mayTest ? (
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<Send aria-hidden />}
            loading={busy === "app"}
            disabled={!app.webhook_url}
            onClick={() => void send()}
          >
            {t("miniapp.deliveries.send_test")}
          </Button>
        ) : null
      ) : active.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted">{t("miniapp.sandbox.no_test_endpoint")}</p>
          {onGoTo ? (
            <Button variant="ghost" size="sm" onClick={() => onGoTo("endpoints")}>
              {t("miniapp.tab.endpoints")}
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-lg border border-line">
          {active.map((endpoint) => (
            <li key={endpoint.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
              <span className="min-w-0 flex-1 break-all font-mono text-xs text-foreground">{endpoint.url}</span>
              {mayTest ? (
                <Button
                  variant="outline"
                  size="sm"
                  leadingIcon={<Send aria-hidden />}
                  loading={busy === endpoint.id}
                  onClick={() => void send(endpoint)}
                  aria-label={t("miniapp.endpoints.test_for", { url: endpoint.url })}
                >
                  {t("miniapp.endpoints.test")}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {result ? (
        <Alert
          variant={result.ok ? "success" : "danger"}
          title={result.ok ? t("miniapp.deliveries.test_ok") : t("miniapp.deliveries.test_failed")}
          live
        >
          {result.detail}
          {!result.ok && result.error ? <span className="mt-1 block break-words font-mono text-xs">{result.error}</span> : null}
        </Alert>
      ) : null}
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </Card>
  );
}
