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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  toast,
} from "@gerege-systems/ui";
import { FileJson, Inbox, RefreshCw, Send } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import type { DevApp, Environment } from "@/features/miniapp/api/miniapp";
import {
  DELIVERY_STATUSES,
  miniappConsoleApi,
  type Delivery,
  type DeliveryStatus,
  type WebhookTestResult,
} from "@/features/miniapp/api/miniapp-console";
import {
  DELIVERY_EVENT_TYPES,
  miniappEndpointsApi,
  type WebhookEndpoint,
  type WebhookEvent,
} from "@/features/miniapp/api/miniapp-endpoints";
import { StackedSheet, appear } from "@/shared/motion";
import { MiniappState, Row, appearing } from "../parts";
import { describeMiniappError } from "../form";
import { DELIVERY_TONE, prettyPayload } from "../sandbox";

type StatusFilter = DeliveryStatus | "all";
type EnvFilter = Environment | "all";
const ALL = "all";
const PAGE = 20;

/**
 * The app's webhook outbox, newest first: every event the module queued for
 * it, how each delivery went, the body exactly as it was signed, and "send
 * again" for any one of them. A signed `webhook.test` goes through the same
 * outbox and signer as a real event, so a test that passes is a test of the
 * road real events take.
 *
 * With `endpoints` (the module's 1.9.0, WebhookEndpointsTab) an event is
 * delivered to each endpoint on its own: the log filters by endpoint and by
 * event type, an event opens with its delivery to every endpoint, and "send
 * again" goes to one endpoint or to all. The test then lives on each endpoint
 * rather than here.
 */
export function WebhookDeliveries({ app, manage, endpoints }: { app: DevApp; manage: boolean; endpoints?: WebhookEndpoint[] }) {
  const { t } = useI18n();
  const [status, setStatus] = useState<StatusFilter>("all");
  const [environment, setEnvironment] = useState<EnvFilter>("all");
  const [endpoint, setEndpoint] = useState<string>(ALL);
  const [type, setType] = useState<string>(ALL);
  const [items, setItems] = useState<Delivery[] | null>(null);
  const [next, setNext] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<WebhookTestResult | null>(null);
  const [testError, setTestError] = useState("");
  const [viewing, setViewing] = useState<Delivery | null>(null);
  const [retrying, setRetrying] = useState<string | null>(null);
  const request = useRef(0);
  const perEndpoint = endpoints !== undefined;
  const hasWebhook = !!app.webhook_url || (endpoints?.length ?? 0) > 0;

  const load = useCallback(
    async (cursor?: string) => {
      const id = ++request.current;
      try {
        const page = await miniappConsoleApi.deliveries(app.id, {
          status: status === "all" ? undefined : status,
          environment: environment === "all" ? undefined : environment,
          endpoint_id: endpoint === ALL ? undefined : endpoint,
          type: type === ALL ? undefined : type,
          limit: PAGE,
          cursor,
        });
        if (id !== request.current) return;
        setItems((current) => (cursor ? [...(current || []), ...(page.items || [])] : page.items || []));
        setNext(page.next_cursor || undefined);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      }
    },
    [app.id, status, environment, endpoint, type],
  );

  useEffect(() => {
    setItems(null);
    void load();
  }, [load]);

  async function more() {
    setLoadingMore(true);
    await load(next);
    setLoadingMore(false);
  }

  async function sendTest() {
    setTesting(true);
    setTestError("");
    setResult(null);
    try {
      const answer = await miniappConsoleApi.webhookTest(app.id);
      setResult(answer);
      void load();
    } catch (err) {
      setTestError(describeMiniappError(err, t));
    } finally {
      setTesting(false);
    }
  }

  async function retry(delivery: Delivery, endpointId?: string) {
    setRetrying(delivery.id);
    try {
      // The log filtered to one endpoint sends again to that one; otherwise to every endpoint it is owed to.
      const target = endpointId ?? (endpoint === ALL ? undefined : endpoint);
      const queued = target
        ? await miniappConsoleApi.redeliver(app.id, delivery.id, target)
        : await miniappConsoleApi.redeliver(app.id, delivery.id);
      setItems((current) => (current || []).map((d) => (d.id === queued.id ? queued : d)));
      toast({ variant: "success", title: t("miniapp.deliveries.retry_done") });
    } catch (err) {
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    } finally {
      setRetrying(null);
    }
  }

  return (
    <Card padding="none" {...appearing(2)}>
      <div className="flex flex-wrap items-start gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold text-foreground">{t("miniapp.deliveries.title")}</h2>
          <p className="text-xs text-muted">{t("miniapp.deliveries.subtitle")}</p>
        </div>
        {manage && !perEndpoint ? (
          <Button
            variant="outline"
            size="sm"
            leadingIcon={<Send aria-hidden />}
            loading={testing}
            disabled={!hasWebhook}
            onClick={() => void sendTest()}
          >
            {t("miniapp.deliveries.send_test")}
          </Button>
        ) : null}
      </div>

      <div className="space-y-3 px-4 py-3">
        {!hasWebhook ? <Alert variant="info">{t("miniapp.deliveries.no_webhook")}</Alert> : null}
        {result ? <TestResult result={result} /> : null}
        {testError ? (
          <Alert variant="danger" live>
            {testError}
          </Alert>
        ) : null}
        <div className={perEndpoint ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "grid gap-3 sm:grid-cols-2"}>
          <Select value={status} onValueChange={(value) => setStatus(value as StatusFilter)}>
            <SelectTrigger aria-label={t("miniapp.deliveries.filter_status")} />
            <SelectContent>
              <SelectItem value="all">{t("miniapp.deliveries.all_statuses")}</SelectItem>
              {DELIVERY_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`miniapp.delivery_status.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={environment} onValueChange={(value) => setEnvironment(value as EnvFilter)}>
            <SelectTrigger aria-label={t("miniapp.deliveries.filter_environment")} />
            <SelectContent>
              <SelectItem value="all">{t("miniapp.deliveries.all_environments")}</SelectItem>
              <SelectItem value="live">{t("miniapp.environment.live")}</SelectItem>
              <SelectItem value="test">{t("miniapp.environment.test")}</SelectItem>
            </SelectContent>
          </Select>
          {perEndpoint ? (
            <>
              <Select value={endpoint} onValueChange={setEndpoint}>
                <SelectTrigger aria-label={t("miniapp.deliveries.filter_endpoint")} />
                <SelectContent>
                  <SelectItem value={ALL}>{t("miniapp.deliveries.all_endpoints")}</SelectItem>
                  {(endpoints || []).map((ep) => (
                    <SelectItem key={ep.id} value={ep.id}>
                      {t(`miniapp.environment.${ep.environment}`)} · {ep.url}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger aria-label={t("miniapp.deliveries.filter_type")} />
                <SelectContent>
                  <SelectItem value={ALL}>{t("miniapp.deliveries.all_types")}</SelectItem>
                  {DELIVERY_EVENT_TYPES.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </>
          ) : null}
        </div>
      </div>

      {error && !items ? (
        <div className="p-4">
          <MiniappState error={error} onRetry={() => void load()} feature />
        </div>
      ) : !items ? (
        <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState className="py-12" icon={<Inbox />} title={t("miniapp.deliveries.empty")} />
      ) : (
        <ol className="divide-y divide-line border-t border-line">
          {items.map((delivery, i) => {
            const anim = appear(i % 20);
            return (
              <li key={delivery.id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${anim.className}`} style={anim.style}>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-mono text-sm text-foreground">{delivery.type}</span>
                    <Badge variant="subtle" tone={DELIVERY_TONE[delivery.status] ?? "neutral"} dot>
                      {t(`miniapp.delivery_status.${delivery.status}`)}
                    </Badge>
                    <Badge variant="outline" tone={delivery.environment === "live" ? "accent" : "neutral"}>
                      {t(`miniapp.environment.${delivery.environment}`)}
                    </Badge>
                  </p>
                  <p className="text-xs text-muted">
                    <time dateTime={delivery.created_at}>{formatMoment(delivery.created_at)}</time>
                    {" · "}
                    {t("miniapp.deliveries.attempts", { count: delivery.attempts })}
                    {delivery.last_status_code ? ` · HTTP ${delivery.last_status_code}` : ""}
                  </p>
                  {delivery.last_error ? <p className="break-words text-xs text-danger">{delivery.last_error}</p> : null}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    leadingIcon={<FileJson aria-hidden />}
                    onClick={() => setViewing(delivery)}
                    aria-label={t("miniapp.deliveries.view_for", { id: delivery.id })}
                  >
                    {t("miniapp.deliveries.view")}
                  </Button>
                  {manage && hasWebhook && delivery.status !== "pending" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      leadingIcon={<RefreshCw aria-hidden />}
                      loading={retrying === delivery.id}
                      onClick={() => void retry(delivery)}
                      aria-label={t("miniapp.deliveries.retry_for", { id: delivery.id })}
                    >
                      {t("miniapp.deliveries.retry")}
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {items && next ? (
        <div className="border-t border-line p-3 text-center">
          <Button variant="ghost" size="sm" loading={loadingMore} onClick={() => void more()}>
            {t("miniapp.action.load_more")}
          </Button>
        </div>
      ) : null}

      <PayloadSheet
        app={app}
        delivery={viewing}
        endpoints={endpoints}
        onRetry={manage && hasWebhook ? (delivery, endpointId) => void retry(delivery, endpointId) : undefined}
        onClose={() => setViewing(null)}
      />
    </Card>
  );
}

/** How the test event went: the receiver's status and how long it took, or why it failed. */
function TestResult({ result }: { result: WebhookTestResult }) {
  const { t } = useI18n();
  const detail = t("miniapp.deliveries.test_detail", { code: result.status_code ?? "—", ms: result.duration_ms });
  return result.ok ? (
    <Alert variant="success" title={t("miniapp.deliveries.test_ok")} live>
      {detail}
    </Alert>
  ) : (
    <Alert variant="danger" title={t("miniapp.deliveries.test_failed")} live>
      {detail}
      {result.error ? <span className="mt-1 block break-words font-mono text-xs">{result.error}</span> : null}
    </Alert>
  );
}

/**
 * One event: its delivery record and the body as it was signed — and, with
 * endpoints, its delivery to each of them (GET …/webhook/events/{id}), each
 * with its own "send again".
 */
function PayloadSheet({
  app,
  delivery,
  endpoints,
  onRetry,
  onClose,
}: {
  app: DevApp;
  delivery: Delivery | null;
  endpoints?: WebhookEndpoint[];
  onRetry?: (delivery: Delivery, endpointId: string) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  // The last one shown, so the sheet keeps its content while it slides out.
  const [shown, setShown] = useState(delivery);
  const [event, setEvent] = useState<WebhookEvent | null>(null);
  if (delivery && delivery !== shown) setShown(delivery);
  const perEndpoint = endpoints !== undefined;

  useEffect(() => {
    if (!delivery || !perEndpoint) return;
    let alive = true;
    setEvent(null);
    miniappEndpointsApi.event(app.id, delivery.id).then(
      (answer) => alive && setEvent(answer),
      // The record in the list is still worth showing on its own.
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [app.id, delivery, perEndpoint]);
  return (
    <StackedSheet open={!!delivery} onOpenChange={(open) => !open && onClose()} title={shown?.type ?? ""} description={shown?.id}>
      {shown ? (
        <>
          <dl className="divide-y divide-line rounded-lg border border-line text-sm">
            <Row label={t("miniapp.deliveries.status")}>{t(`miniapp.delivery_status.${shown.status}`)}</Row>
            <Row label={t("miniapp.deliveries.environment")}>{t(`miniapp.environment.${shown.environment}`)}</Row>
            <Row label={t("miniapp.deliveries.created")}>{formatMoment(shown.created_at)}</Row>
            <Row label={t("miniapp.deliveries.attempts_label")}>{shown.attempts}</Row>
            {shown.last_status_code ? <Row label={t("miniapp.deliveries.last_code")}>HTTP {shown.last_status_code}</Row> : null}
            {shown.next_attempt_at && shown.status === "pending" ? (
              <Row label={t("miniapp.deliveries.next_attempt")}>{formatMoment(shown.next_attempt_at)}</Row>
            ) : null}
            {shown.delivered_at ? <Row label={t("miniapp.deliveries.delivered_at")}>{formatMoment(shown.delivered_at)}</Row> : null}
            {shown.object_id ? (
              <Row label={t("miniapp.deliveries.object")}>
                <span className="font-mono text-xs">{shown.object_id}</span>
              </Row>
            ) : null}
          </dl>
          {shown.last_error ? <Alert variant="danger">{shown.last_error}</Alert> : null}
          {event && event.id === shown.id && event.deliveries.length > 0 ? (
            <section className="space-y-1.5">
              <h3 className="text-sm font-medium text-foreground">{t("miniapp.deliveries.per_endpoint")}</h3>
              <ul className="divide-y divide-line rounded-lg border border-line">
                {event.deliveries.map((d) => (
                  <li key={d.endpoint_id} className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 space-y-0.5">
                      <span className="block break-all font-mono text-xs text-foreground">
                        {d.url || endpoints?.find((ep) => ep.id === d.endpoint_id)?.url || d.endpoint_id}
                      </span>
                      <span className="block text-xs text-muted">
                        {t(`miniapp.delivery_status.${d.status}`)} · {t("miniapp.deliveries.attempts", { count: d.attempts })}
                        {d.last_status_code ? ` · HTTP ${d.last_status_code}` : ""}
                        {d.last_attempt_at ? ` · ${formatMoment(d.last_attempt_at)}` : ""}
                      </span>
                      {d.last_error ? <span className="block break-words text-xs text-danger">{d.last_error}</span> : null}
                    </span>
                    {onRetry && d.status !== "pending" ? (
                      <Button
                        variant="outline"
                        size="sm"
                        leadingIcon={<RefreshCw aria-hidden />}
                        onClick={() => onRetry(shown, d.endpoint_id)}
                        aria-label={t("miniapp.deliveries.retry_to", { url: d.url || d.endpoint_id })}
                      >
                        {t("miniapp.deliveries.retry")}
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <section className="space-y-1.5">
            <h3 className="text-sm font-medium text-foreground">{t("miniapp.deliveries.payload")}</h3>
            <pre
              className="max-h-[50vh] overflow-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs text-foreground"
              tabIndex={0}
            >
              {prettyPayload(shown.payload) || "—"}
            </pre>
          </section>
        </>
      ) : null}
    </StackedSheet>
  );
}
