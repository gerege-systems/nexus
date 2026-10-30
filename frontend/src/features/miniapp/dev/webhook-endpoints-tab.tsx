"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Badge, Button, Card, Checkbox, EmptyState, Input, Skeleton, Switch, cn, toast } from "@gerege-systems/ui";
import { Pencil, Plus, Power, RotateCcw, Send, Trash2, Webhook } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { errorStatus } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import { kindOf, type DevApp, type Environment } from "@/features/miniapp/api/miniapp";
import {
  MAX_ENDPOINTS,
  MAX_ENDPOINT_DESCRIPTION,
  WEBHOOK_EVENT_TYPES,
  miniappEndpointsApi,
  successRate,
  webhookEnvLine,
  type EndpointTestResult,
  type EndpointWithSecret,
  type WebhookEndpoint,
} from "@/features/miniapp/api/miniapp-endpoints";
import { StackedSheet, appear } from "@/shared/motion";
import { IconChip, MiniappState, appearing } from "../parts";
import { ConfirmSheet, SecretSheet } from "../sheets";
import { describeMiniappError, issuesByField, issuesOf, originOf } from "../form";
import { WebhookTab } from "./webhook-tab";
import { WebhookDeliveries } from "./webhook-deliveries";
import { CodeBlock, EnvSwitch, TestModeBanner, defaultEnvironment } from "./env-parts";

const STATUS_TONE = { active: "success", disabled: "neutral", auto_disabled: "danger" } as const;

/** What an endpoint's row lets its developer do, by what may change it (§3.5, §3.6). */
export function endpointRights(endpoint: Pick<WebhookEndpoint, "environment">, can: (code: string) => boolean, manage: boolean) {
  const develop = manage && can("miniapp.develop");
  // A live endpoint's address and secret are as sensitive as a live key: they
  // decide where the organisation's payment events go and who can forge one.
  const sensitive = endpoint.environment === "live" ? develop && can("miniapp.keys.live") : develop;
  return { edit: develop, address: sensitive, rotate: sensitive, test: develop, remove: sensitive };
}

/**
 * Where an app's events go (the module's 1.9.0; docs/developer-platform.md
 * §5.2): up to five endpoints per environment, each with its own filter, its
 * own signing secret (a rotation keeps the old one signing for a day) and its
 * own delivery log, switched off by the module after five days of nothing but
 * failures — and the log of every delivery underneath, by endpoint.
 *
 * Endpoint №1 is the app's webhook_url as it always was, one URL and one
 * secret for both environments; changing it here changes it in both.
 *
 * An older module answers 404, and the tab is the single webhook (WebhookTab).
 */
export function WebhookEndpointsTab({ app, manage, reload }: { app: DevApp; manage: boolean; reload: () => Promise<DevApp | null> }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const [env, setEnv] = useState<Environment>(() => defaultEnvironment(app));
  // Every environment's (null while loading): the delivery log below names endpoints of both.
  const [all, setAll] = useState<WebhookEndpoint[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<WebhookEndpoint | null>(null);
  const [rotating, setRotating] = useState<WebhookEndpoint | null>(null);
  const [removing, setRemoving] = useState<WebhookEndpoint | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [tested, setTested] = useState<Record<string, EndpointTestResult>>({});
  const [testing, setTesting] = useState<string | null>(null);
  const request = useRef(0);
  const suspended = app.review_status === "suspended";
  const develop = manage && can("miniapp.develop");
  const addRight = env === "live" ? develop && can("miniapp.keys.live") : develop;

  const load = useCallback(async () => {
    const id = ++request.current;
    try {
      const page = await miniappEndpointsApi.list(app.id);
      if (id !== request.current) return;
      setAll(page.data || []);
      setError(null);
    } catch (err) {
      if (id === request.current) setError(err);
    }
  }, [app.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const endpoints = useMemo(() => (all ? all.filter((ep) => ep.environment === env) : null), [all, env]);

  // Endpoint №1 lives in the app's own row too; the editor's copy has to follow.
  async function changed(endpoint?: WebhookEndpoint) {
    await load();
    if (!endpoint || endpoint.legacy) void reload();
  }

  async function test(endpoint: WebhookEndpoint) {
    setTesting(endpoint.id);
    try {
      const result = await miniappEndpointsApi.test(app.id, endpoint.id);
      setTested((current) => ({ ...current, [endpoint.id]: result }));
    } catch (err) {
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    } finally {
      setTesting(null);
    }
  }

  async function toggle(endpoint: WebhookEndpoint, on: boolean) {
    try {
      const updated = await miniappEndpointsApi.update(app.id, endpoint.id, { status: on ? "active" : "disabled" });
      setAll((current) => (current || []).map((ep) => (ep.id === updated.id ? updated : ep)));
      toast({ variant: "success", title: on ? t("miniapp.endpoints.enabled") : t("miniapp.endpoints.disabled_done") });
    } catch (err) {
      toast({ variant: "danger", title: describeMiniappError(err, t) });
    }
  }

  if (error && !endpoints && errorStatus(error) === 404) return <WebhookTab app={app} manage={manage} reload={reload} />;
  if (error && !endpoints) return <MiniappState error={error} onRetry={() => void load()} />;

  const count = endpoints?.length ?? 0;
  const payments = kindOf(app) === "merchant" || app.scopes.includes("payments");

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <Webhook />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.endpoints.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.endpoints.subtitle")}</p>
          </div>
          <EnvSwitch value={env} onChange={setEnv} />
        </div>
        {env === "test" ? <TestModeBanner /> : null}
        {payments && all && all.length === 0 ? <Alert variant="warning">{t("miniapp.endpoints.payments_required")}</Alert> : null}
        {suspended ? <Alert variant="warning">{t("miniapp.refusal.suspended")}</Alert> : null}
        {manage && !addRight ? (
          <p className="text-xs text-muted">{t(env === "live" ? "miniapp.endpoints.need_keys_live" : "miniapp.keys.need_develop")}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          {addRight ? (
            <Button
              variant="primary"
              leadingIcon={<Plus aria-hidden />}
              disabled={suspended || !endpoints || count >= MAX_ENDPOINTS}
              onClick={() => setAdding(true)}
            >
              {t("miniapp.endpoints.add")}
            </Button>
          ) : null}
          <p className="tabular text-xs text-muted">{t("miniapp.endpoints.count", { count, limit: MAX_ENDPOINTS })}</p>
        </div>
      </Card>

      <Card padding="none" {...appearing(1)}>
        {!endpoints ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : endpoints.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<Webhook />}
            title={t("miniapp.endpoints.empty")}
            description={t("miniapp.endpoints.empty_body")}
          />
        ) : (
          <ul className="divide-y divide-line">
            {endpoints.map((endpoint, i) => {
              const rights = endpointRights(endpoint, can, manage && !suspended);
              const anim = appear(i % 20);
              const rate = successRate(endpoint.deliveries_24h);
              const result = tested[endpoint.id];
              return (
                <li key={endpoint.id} className={cn("space-y-3 px-4 py-4", anim.className)} style={anim.style}>
                  <div className="flex flex-wrap items-start gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="break-all font-mono text-sm text-foreground">{endpoint.url}</p>
                      <p className="flex flex-wrap items-center gap-2">
                        <Badge variant="subtle" tone={STATUS_TONE[endpoint.status] ?? "neutral"} dot>
                          {t(`miniapp.endpoints.status.${endpoint.status}`)}
                        </Badge>
                        {endpoint.legacy ? <Badge variant="outline">{t("miniapp.endpoints.legacy")}</Badge> : null}
                        <span className="tabular text-xs text-muted">
                          {rate === null ? t("miniapp.endpoints.no_deliveries") : t("miniapp.endpoints.success_rate", { rate })}
                        </span>
                      </p>
                      {endpoint.description ? <p className="text-sm text-foreground">{endpoint.description}</p> : null}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {rights.test ? (
                        <Button
                          variant="outline"
                          size="sm"
                          leadingIcon={<Send aria-hidden />}
                          loading={testing === endpoint.id}
                          onClick={() => void test(endpoint)}
                          aria-label={t("miniapp.endpoints.test_for", { url: endpoint.url })}
                        >
                          {t("miniapp.endpoints.test")}
                        </Button>
                      ) : null}
                      {rights.edit ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={<Pencil aria-hidden />}
                          onClick={() => setEditing(endpoint)}
                          aria-label={t("miniapp.endpoints.edit_for", { url: endpoint.url })}
                        >
                          {t("miniapp.endpoints.edit")}
                        </Button>
                      ) : null}
                      {rights.rotate ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={<RotateCcw aria-hidden />}
                          onClick={() => setRotating(endpoint)}
                          aria-label={t("miniapp.endpoints.rotate_for", { url: endpoint.url })}
                        >
                          {t("miniapp.endpoints.rotate")}
                        </Button>
                      ) : null}
                      {rights.remove ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          leadingIcon={<Trash2 aria-hidden />}
                          onClick={() => setRemoving(endpoint)}
                          aria-label={t("miniapp.endpoints.remove_for", { url: endpoint.url })}
                        >
                          {t("miniapp.endpoints.remove")}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <ul className="flex flex-wrap gap-1.5" aria-label={t("miniapp.endpoints.events")}>
                    {endpoint.event_types.length === 0 ? (
                      <li>
                        <Badge variant="outline">{t("miniapp.endpoints.all_events")}</Badge>
                      </li>
                    ) : (
                      endpoint.event_types.map((type) => (
                        <li key={type}>
                          <Badge variant="outline">
                            <span className="font-mono text-[11px]">{type}</span>
                          </Badge>
                        </li>
                      ))
                    )}
                  </ul>
                  {endpoint.status === "auto_disabled" ? (
                    <Alert variant="danger" title={t("miniapp.endpoints.auto_disabled_title")}>
                      {endpoint.disabled_reason || t("miniapp.endpoints.auto_disabled_body")}
                    </Alert>
                  ) : endpoint.failing_since ? (
                    <Alert variant="warning">{t("miniapp.endpoints.failing_since", { date: formatMoment(endpoint.failing_since) })}</Alert>
                  ) : null}
                  {endpoint.previous_secret_until ? (
                    <p className="text-xs text-muted">
                      {t("miniapp.endpoints.previous_secret", { date: formatMoment(endpoint.previous_secret_until) })}
                    </p>
                  ) : null}
                  {result ? <TestOutcome result={result} /> : null}
                  {rights.edit ? (
                    <Switch
                      label={t("miniapp.endpoints.active")}
                      description={endpoint.status === "auto_disabled" ? t("miniapp.endpoints.reenable_hint") : undefined}
                      checked={endpoint.status === "active"}
                      onCheckedChange={(on) => void toggle(endpoint, on)}
                    />
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card padding="lg" {...appearing(2, "space-y-2")}>
        <h2 className="text-sm font-semibold text-foreground">{t("miniapp.webhook.verify_title")}</h2>
        <p className="text-xs text-muted">{t("miniapp.webhook.verify_body")}</p>
      </Card>

      <WebhookDeliveries app={app} manage={manage} endpoints={all ?? []} />

      <EndpointSheet
        open={adding}
        onOpenChange={setAdding}
        app={app}
        env={env}
        onSaved={(answer) => {
          if ("webhook_secret" in answer) setSecret(answer.webhook_secret);
          void changed();
        }}
      />
      <EndpointSheet
        open={!!editing}
        onOpenChange={(open) => !open && setEditing(null)}
        app={app}
        env={editing?.environment ?? env}
        endpoint={editing}
        addressRight={editing ? endpointRights(editing, can, manage).address : false}
        onSaved={(answer) => {
          void changed("endpoint" in answer ? answer.endpoint : answer);
          toast({ variant: "success", title: t("miniapp.endpoints.saved") });
        }}
      />
      <ConfirmSheet
        open={!!rotating}
        onOpenChange={(open) => !open && setRotating(null)}
        title={t("miniapp.endpoints.rotate_title")}
        description={rotating?.legacy ? t("miniapp.endpoints.rotate_legacy_body") : t("miniapp.endpoints.rotate_body")}
        confirmLabel={t("miniapp.endpoints.rotate")}
        onConfirm={async () => {
          if (!rotating) return;
          const answer = await miniappEndpointsApi.rotate(app.id, rotating.id);
          setSecret(answer.webhook_secret);
          void changed(answer.endpoint);
        }}
      >
        {rotating ? (
          <code className="block break-all rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs">{rotating.url}</code>
        ) : null}
      </ConfirmSheet>
      <ConfirmSheet
        open={!!removing}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t("miniapp.endpoints.remove_title")}
        description={removing?.legacy ? t("miniapp.endpoints.remove_legacy_body") : t("miniapp.endpoints.remove_body")}
        confirmLabel={t("miniapp.endpoints.remove")}
        destructive
        onConfirm={async () => {
          if (!removing) return;
          await miniappEndpointsApi.remove(app.id, removing.id);
          void changed(removing);
        }}
      >
        {removing ? (
          <code className="block break-all rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs">{removing.url}</code>
        ) : null}
      </ConfirmSheet>
      <SecretSheet
        secret={secret}
        title={t("miniapp.secret.webhook_title")}
        download={secret ? { filename: `${app.slug}-webhook.env`, content: webhookEnvLine(secret) } : null}
        onClose={() => setSecret(null)}
      >
        {secret ? (
          <CodeBlock label={t("miniapp.keys.env_lines")} code={webhookEnvLine(secret)} copyLabel={t("miniapp.keys.copy_env")} />
        ) : null}
      </SecretSheet>
    </div>
  );
}

function TestOutcome({ result }: { result: EndpointTestResult }) {
  const { t } = useI18n();
  const detail = t("miniapp.deliveries.test_detail", { code: result.status_code ?? "—", ms: result.duration_ms });
  return (
    <Alert
      variant={result.ok ? "success" : "danger"}
      title={result.ok ? t("miniapp.deliveries.test_ok") : t("miniapp.deliveries.test_failed")}
      live
    >
      {detail}
      {!result.ok && result.error ? <span className="mt-1 block break-words font-mono text-xs">{result.error}</span> : null}
    </Alert>
  );
}

/**
 * Adding an endpoint, or editing one: its URL (https), a line saying what it
 * is, and which events it takes — none ticked is every event. A new endpoint
 * answers with its secret, once; editing never does.
 */
function EndpointSheet({
  open,
  onOpenChange,
  app,
  env,
  endpoint,
  addressRight = true,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: DevApp;
  env: Environment;
  endpoint?: WebhookEndpoint | null;
  addressRight?: boolean;
  onSaved: (answer: EndpointWithSecret | WebhookEndpoint) => void;
}) {
  const { t } = useI18n();
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [types, setTypes] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const editing = !!endpoint;

  useEffect(() => {
    if (!open) return;
    setUrl(endpoint?.url ?? "");
    setDescription(endpoint?.description ?? "");
    setTypes(endpoint?.event_types ?? []);
    setErrors({});
    setFailure("");
  }, [open, endpoint]);

  function toggle(type: string, on: boolean) {
    setTypes((current) => (on ? [...current.filter((x) => x !== type), type] : current.filter((x) => x !== type)));
  }

  async function save() {
    const local: Record<string, string> = {};
    if (!originOf(url)) local.url = t("miniapp.endpoints.error_url");
    if ([...description.trim()].length > MAX_ENDPOINT_DESCRIPTION)
      local.description = t("miniapp.endpoints.error_description", { max: MAX_ENDPOINT_DESCRIPTION });
    setErrors(local);
    if (Object.keys(local).length > 0) return;
    setSaving(true);
    setFailure("");
    try {
      // Keep the canonical order, so two endpoints with the same filter read the same.
      const ordered = WEBHOOK_EVENT_TYPES.filter((type) => types.includes(type));
      if (endpoint) {
        const patch: { url?: string; description?: string; event_types?: string[] } = {};
        if (url.trim() !== endpoint.url) patch.url = url.trim();
        if (description.trim() !== endpoint.description) patch.description = description.trim();
        if (ordered.join() !== endpoint.event_types.join()) patch.event_types = ordered;
        const saved = Object.keys(patch).length ? await miniappEndpointsApi.update(app.id, endpoint.id, patch) : endpoint;
        onOpenChange(false);
        onSaved(saved);
      } else {
        const created = await miniappEndpointsApi.create(app.id, {
          url: url.trim(),
          environment: env,
          description: description.trim(),
          event_types: ordered,
        });
        onOpenChange(false);
        onSaved(created);
      }
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      if (byField.url || byField.description) setErrors({ url: byField.url, description: byField.description });
      setFailure(describeMiniappError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? t("miniapp.endpoints.edit_title") : t("miniapp.endpoints.add_title", { env: t(`miniapp.environment.${env}`) })}
      description={editing ? endpoint?.id : t("miniapp.endpoints.add_subtitle")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={() => onOpenChange(false)}>
            {t("base.action.cancel")}
          </Button>
          <Button
            variant="primary"
            className="flex-1"
            loading={saving}
            leadingIcon={editing ? undefined : <Power aria-hidden />}
            onClick={() => void save()}
          >
            {editing ? t("miniapp.endpoints.save") : t("miniapp.endpoints.add")}
          </Button>
        </div>
      }
    >
      {endpoint?.legacy ? <Alert variant="info">{t("miniapp.endpoints.legacy_hint")}</Alert> : null}
      {env === "live" && (!editing || addressRight) ? <Alert variant="info">{t("miniapp.endpoints.live_step_up")}</Alert> : null}
      <Input
        label={t("miniapp.field.webhook_url")}
        type="url"
        className="[&_input]:font-mono"
        placeholder="https://api.example.mn/gerege/webhook"
        value={url}
        disabled={editing && !addressRight}
        error={errors.url || undefined}
        helperText={t("miniapp.webhook.url_hint")}
        onChange={(event) => setUrl(event.target.value)}
      />
      <Input
        label={t("miniapp.endpoints.description")}
        maxLength={MAX_ENDPOINT_DESCRIPTION}
        value={description}
        error={errors.description || undefined}
        onChange={(event) => setDescription(event.target.value)}
      />
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.endpoints.events")}</legend>
        <p className="text-xs text-muted">
          {types.length === 0 ? t("miniapp.endpoints.events_all_hint") : t("miniapp.endpoints.events_some_hint", { count: types.length })}
        </p>
        {WEBHOOK_EVENT_TYPES.map((type) => (
          <Checkbox
            key={type}
            label={<span className="font-mono text-xs">{type}</span>}
            checked={types.includes(type)}
            onCheckedChange={(on) => toggle(type, on === true)}
          />
        ))}
      </fieldset>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
