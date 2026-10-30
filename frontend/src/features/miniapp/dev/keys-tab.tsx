"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Checkbox,
  EmptyState,
  Input,
  RadioGroup,
  RadioItem,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  Skeleton,
  Switch,
  Textarea,
  cn,
  toast,
} from "@gerege-systems/ui";
import { Ban, KeyRound, Pencil, Plus, RotateCcw } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { errorStatus } from "@/shared/api/error";
import { formatMoment } from "@/shared/datetime";
import type { DevApp, Environment } from "@/features/miniapp/api/miniapp";
import {
  curlExample,
  envFile,
  localised,
  miniappKeysApi,
  presetScopes,
  type ApiKey,
  type IssuedKey,
  type KeyCatalogue,
  type KeyPreset,
} from "@/features/miniapp/api/miniapp-keys";
import { StackedSheet, appear } from "@/shared/motion";
import { CopyField, IconChip, MiniappState, appearing } from "../parts";
import { SecretSheet } from "../sheets";
import { describeMiniappError, issuesByField, issuesOf } from "../form";
import { CredentialsTab } from "./credentials-tab";
import { CodeBlock, DocsLink, EnvSwitch, TestModeBanner, apiOrigin, defaultEnvironment } from "./env-parts";

/** How long a new key lives, as the form offers it; null is until revoked. */
const LIFETIMES = [null, 30, 90, 180, 365] as const;
/** How long a rolled key keeps working beside its successor, in seconds. */
const OVERLAPS = [0, 3_600, 86_400, 3 * 86_400, 7 * 86_400] as const;
const REASON_LIMIT = 200;
const CUSTOM = "custom";

/** The lines of an allowlist textarea, as the module reads them: one address or network per line (or comma). */
export function ipLines(text: string): string[] {
  return text
    .split(/[\n,]+/)
    .map((line) => line.trim())
    .filter((line, i, all) => line && all.indexOf(line) === i);
}

/** What a key's row may still do: a revoked or expired key is history; a rolled one only waits to stop. */
export function keyActions(key: ApiKey): { edit: boolean; roll: boolean; revoke: boolean } {
  const working = key.status === "active";
  return { edit: working && !key.rolled_to, roll: working && !key.rolled_to, revoke: key.status !== "revoked" };
}

/**
 * An app's API keys (the module's 1.8.0; docs/developer-platform.md §3.2–3.4):
 * named, scoped keys per environment — one for the checkout server, one for
 * the BI script that may only read — each with an IP allowlist and an expiry,
 * rolled with an overlap so a new secret is deployed with no outage, and
 * revoked at once with a reason.
 *
 * Who may do what is the module's (§3.5): a test key is `miniapp.develop`'s, a
 * live one `miniapp.keys.live`'s (an administrator holds both); the buttons
 * follow, the server decides. A live key also asks for a fresh sign-in, which
 * request() turns into the sign-in sheet; until the module can ask
 * (`live_keys_available` false) live keys are not made here, and the app's
 * original live secret — still what submission checks — comes from the card
 * below the list, as before 1.8.0.
 *
 * A secret is shown once, in a sheet that stays until the developer says it is
 * saved, with the lines to paste and a file to download. The list never
 * carries one: `…hint` is its last four characters.
 *
 * An older module answers 404 here, and the tab is the app's single pair
 * (CredentialsTab) as it was.
 */
export function KeysTab({ app, manage, reload }: { app: DevApp; manage: boolean; reload: () => Promise<DevApp | null> }) {
  const { t } = useI18n();
  const { can } = useAccess();
  const [env, setEnv] = useState<Environment>(() => defaultEnvironment(app));
  const [catalogue, setCatalogue] = useState<KeyCatalogue | null>(null);
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [revoked, setRevoked] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ApiKey | null>(null);
  const [rolling, setRolling] = useState<ApiKey | null>(null);
  const [revoking, setRevoking] = useState<ApiKey | null>(null);
  const [issued, setIssued] = useState<IssuedKey | null>(null);
  const request = useRef(0);
  // The catalogue is read once: it is the same for every environment and page.
  const catalogueRef = useRef<KeyCatalogue | null>(null);

  // A test key is a developer's; a live one is the organisation's to hand out.
  const mayWrite = manage && (env === "live" ? can("miniapp.keys.live") : can("miniapp.develop"));
  const suspended = app.review_status === "suspended" || app.status === "disabled";
  const liveBlocked = env === "live" && catalogue !== null && !catalogue.live_keys_available;

  const load = useCallback(
    async (cursor?: string) => {
      const id = ++request.current;
      try {
        const [cat, page] = await Promise.all([
          catalogueRef.current ? Promise.resolve(catalogueRef.current) : miniappKeysApi.catalogue(),
          miniappKeysApi.list(app.id, { environment: env, include_revoked: revoked, cursor }),
        ]);
        if (id !== request.current) return;
        catalogueRef.current = cat;
        setCatalogue(cat);
        setKeys((current) => (cursor ? [...(current || []), ...(page.data || [])] : page.data || []));
        setNext(page.next_cursor || null);
        setError(null);
      } catch (err) {
        if (id === request.current) setError(err);
      }
    },
    [app.id, env, revoked],
  );

  useEffect(() => {
    setKeys(null);
    void load();
  }, [load]);

  function replace(key: ApiKey) {
    setKeys((current) => (current || []).map((k) => (k.id === key.id ? key : k)));
  }

  // An older module: the app's one pair, as the tab was before named keys.
  if (error && !keys && errorStatus(error) === 404) return <CredentialsTab app={app} manage={manage} reload={reload} />;
  if (error && !keys) return <MiniappState error={error} onRetry={() => void load()} />;

  const active = (keys || []).filter((k) => k.status === "active" && !k.rolled_to).length;
  const limit = catalogue?.limits?.keys_per_environment ?? 20;

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-4")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <KeyRound />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.keys.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.keys.subtitle")}</p>
          </div>
          <EnvSwitch value={env} onChange={setEnv} />
        </div>
        {env === "test" ? <TestModeBanner /> : null}
        {env === "live" && app.review_status !== "approved" ? <Alert variant="info">{t("miniapp.keys.live_until_approved")}</Alert> : null}
        {liveBlocked ? (
          <Alert variant="info" title={t("miniapp.keys.live_unavailable_title")}>
            {t("miniapp.keys.live_unavailable_body")}
          </Alert>
        ) : null}
        {suspended ? <Alert variant="warning">{t("miniapp.refusal.suspended")}</Alert> : null}
        {manage && !mayWrite ? (
          <p className="text-xs text-muted">{t(env === "live" ? "miniapp.keys.need_keys_live" : "miniapp.keys.need_develop")}</p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          {mayWrite ? (
            <Button
              variant="primary"
              leadingIcon={<Plus aria-hidden />}
              disabled={suspended || liveBlocked || !catalogue || active >= limit}
              onClick={() => setCreating(true)}
            >
              {t("miniapp.keys.create")}
            </Button>
          ) : null}
          <p className="tabular text-xs text-muted">{t("miniapp.keys.count", { count: active, limit })}</p>
          <Switch className="ms-auto" label={t("miniapp.keys.show_revoked")} checked={revoked} onCheckedChange={setRevoked} />
        </div>
      </Card>

      <Card padding="none" {...appearing(1)}>
        {!keys ? (
          <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        ) : keys.length === 0 ? (
          <EmptyState
            className="py-12"
            icon={<KeyRound />}
            title={t(env === "test" ? "miniapp.keys.empty_test" : "miniapp.keys.empty_live")}
            description={<DocsLink>{t("miniapp.keys.quickstart")}</DocsLink>}
          />
        ) : (
          <ul className="divide-y divide-line">
            {keys.map((key, i) => (
              <KeyRow
                key={key.id}
                index={i}
                apiKey={key}
                catalogue={catalogue}
                mayWrite={mayWrite && !suspended}
                liveBlocked={liveBlocked}
                onEdit={() => setEditing(key)}
                onRoll={() => setRolling(key)}
                onRevoke={() => setRevoking(key)}
              />
            ))}
          </ul>
        )}
        {keys && next ? (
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

      {/* Until a live key can be made here, the app's original live secret is still the one review checks. */}
      {catalogue && !catalogue.live_keys_available ? (
        <section className="space-y-2">
          <h2 className="px-1 text-sm font-semibold text-foreground">{t("miniapp.keys.default_title")}</h2>
          <p className="px-1 text-xs text-muted">{t("miniapp.keys.default_body")}</p>
          <CredentialsTab
            app={app}
            manage={manage}
            reload={async () => {
              void load();
              return reload();
            }}
          />
        </section>
      ) : null}

      {catalogue ? (
        <CreateKeySheet
          open={creating}
          onOpenChange={setCreating}
          app={app}
          env={env}
          catalogue={catalogue}
          onCreated={(key) => {
            setKeys((current) => [key, ...(current || [])]);
            setIssued(key);
          }}
        />
      ) : null}
      <EditKeySheet
        apiKey={editing}
        app={app}
        ipAvailable={catalogue?.ip_allowlist_available ?? false}
        onClose={() => setEditing(null)}
        onSaved={(key) => {
          replace(key);
          toast({ variant: "success", title: t("miniapp.keys.saved") });
        }}
      />
      <RollKeySheet
        apiKey={rolling}
        app={app}
        maxOverlap={catalogue?.limits?.max_overlap_seconds ?? 7 * 86_400}
        defaultOverlap={catalogue?.limits?.default_overlap_seconds ?? 86_400}
        onClose={() => setRolling(null)}
        onRolled={(key) => {
          setKeys((current) => [
            key,
            ...(current || []).map((k) => (key.previous_key && k.id === key.previous_key.id ? key.previous_key : k)),
          ]);
          setIssued(key);
        }}
      />
      <RevokeKeySheet
        apiKey={revoking}
        app={app}
        onClose={() => setRevoking(null)}
        onRevoked={(key) => {
          if (revoked) replace(key);
          else setKeys((current) => (current || []).filter((k) => k.id !== key.id));
          toast({ variant: "success", title: t("miniapp.keys.revoked_done") });
        }}
      />
      <SecretSheet
        secret={issued?.client_secret ?? null}
        clientId={issued?.client_id}
        title={t("miniapp.keys.secret_title", { name: issued?.name ?? "" })}
        download={
          issued ? { filename: `${app.slug}-${issued.environment}.env`, content: envFile(issued.client_id, issued.client_secret) } : null
        }
        onClose={() => setIssued(null)}
      >
        {issued ? (
          <>
            {issued.previous_key?.expires_at ? (
              <Alert variant="info">{t("miniapp.keys.rolled_until", { date: formatMoment(issued.previous_key.expires_at) })}</Alert>
            ) : null}
            <CodeBlock
              label={t("miniapp.keys.env_lines")}
              code={envFile(issued.client_id, issued.client_secret)}
              copyLabel={t("miniapp.keys.copy_env")}
            />
            <CodeBlock
              label={t("miniapp.keys.curl")}
              code={curlExample(apiOrigin(), issued.client_id)}
              copyLabel={t("miniapp.keys.copy_curl")}
            />
          </>
        ) : null}
      </SecretSheet>
    </div>
  );
}

const STATUS_TONE = { active: "success", expired: "neutral", revoked: "danger" } as const;

function KeyRow({
  apiKey,
  index,
  catalogue,
  mayWrite,
  liveBlocked,
  onEdit,
  onRoll,
  onRevoke,
}: {
  apiKey: ApiKey;
  index: number;
  catalogue: KeyCatalogue | null;
  mayWrite: boolean;
  liveBlocked: boolean;
  onEdit: () => void;
  onRoll: () => void;
  onRevoke: () => void;
}) {
  const { t, locale } = useI18n();
  const anim = appear(index % 20);
  const actions = keyActions(apiKey);
  const label = (scope: string) => localised(catalogue?.scopes.find((s) => s.scope === scope)?.label, locale) || scope;
  return (
    <li className={cn("space-y-3 px-4 py-4", anim.className)} style={anim.style}>
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="flex flex-wrap items-center gap-2">
            <span className="truncate font-semibold text-foreground">{apiKey.name}</span>
            <Badge variant="subtle" tone={STATUS_TONE[apiKey.status] ?? "neutral"} dot>
              {t(`miniapp.keys.status.${apiKey.status}`)}
            </Badge>
            {apiKey.rolled_to && apiKey.status === "active" ? (
              <Badge variant="outline" tone="warning">
                {t("miniapp.keys.rolled")}
              </Badge>
            ) : null}
            {apiKey.legacy ? <Badge variant="outline">{t("miniapp.keys.legacy")}</Badge> : null}
          </p>
          <p className="text-xs text-muted">
            {apiKey.secret_hint ? <span className="font-mono">{t("miniapp.keys.hint", { hint: apiKey.secret_hint })}</span> : null}
            {apiKey.secret_hint ? " · " : null}
            {t("miniapp.keys.created", { date: formatMoment(apiKey.created_at) })}
            {apiKey.created_by?.name ? ` · ${apiKey.created_by.name}` : ""}
          </p>
        </div>
        {mayWrite ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {actions.edit ? (
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={<Pencil aria-hidden />}
                onClick={onEdit}
                aria-label={t("miniapp.keys.edit_for", { name: apiKey.name })}
              >
                {t("miniapp.keys.edit")}
              </Button>
            ) : null}
            {actions.roll ? (
              <Button
                variant="outline"
                size="sm"
                leadingIcon={<RotateCcw aria-hidden />}
                disabled={liveBlocked}
                onClick={onRoll}
                aria-label={t("miniapp.keys.roll_for", { name: apiKey.name })}
              >
                {t("miniapp.keys.roll")}
              </Button>
            ) : null}
            {actions.revoke ? (
              <Button
                variant="ghost"
                size="sm"
                leadingIcon={<Ban aria-hidden />}
                onClick={onRevoke}
                aria-label={t("miniapp.keys.revoke_for", { name: apiKey.name })}
              >
                {t("miniapp.keys.revoke")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
      <CopyField label="client_id" value={apiKey.client_id} copyLabel={t("miniapp.credentials.copy_client_id")} />
      <ul className="flex flex-wrap gap-1.5" aria-label={t("miniapp.keys.scopes")}>
        {apiKey.scopes.map((scope) => (
          <li key={scope}>
            <Badge variant="outline" title={label(scope)}>
              <span className="font-mono text-[11px]">{scope}</span>
            </Badge>
          </li>
        ))}
      </ul>
      <dl className="grid gap-x-6 gap-y-1 text-xs sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="text-muted">{t("miniapp.keys.ips")}</dt>
          <dd className="min-w-0 break-words font-mono text-foreground">
            {apiKey.allowed_ips.length ? apiKey.allowed_ips.join(", ") : t("miniapp.keys.ips_any")}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted">{t("miniapp.keys.last_used")}</dt>
          <dd className="text-foreground">
            {apiKey.last_used_at ? (
              <>
                <time dateTime={apiKey.last_used_at}>{formatMoment(apiKey.last_used_at)}</time>
                {apiKey.last_used_ip ? <span className="font-mono"> · {apiKey.last_used_ip}</span> : null}
              </>
            ) : (
              t("miniapp.keys.never_used")
            )}
          </dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted">{t("miniapp.keys.expires")}</dt>
          <dd className="text-foreground">
            {apiKey.expires_at ? <time dateTime={apiKey.expires_at}>{formatMoment(apiKey.expires_at)}</time> : t("miniapp.keys.no_expiry")}
          </dd>
        </div>
        {apiKey.revoked_at ? (
          <div className="flex gap-2 sm:col-span-2">
            <dt className="text-muted">{t("miniapp.keys.revoked_at")}</dt>
            <dd className="min-w-0 break-words text-foreground">
              {formatMoment(apiKey.revoked_at)}
              {apiKey.revoke_reason ? ` — ${apiKey.revoke_reason}` : ""}
            </dd>
          </div>
        ) : null}
      </dl>
    </li>
  );
}

/** The days a lifetime choice means, as the RFC 3339 instant the module takes. */
function expiresAt(days: number | null): string | undefined {
  return days === null ? undefined : new Date(Date.now() + days * 86_400_000).toISOString();
}

function CreateKeySheet({
  open,
  onOpenChange,
  app,
  env,
  catalogue,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  app: DevApp;
  env: Environment;
  catalogue: KeyCatalogue;
  onCreated: (key: IssuedKey) => void;
}) {
  const { t, locale } = useI18n();
  const first = catalogue.presets[0];
  const [name, setName] = useState("");
  const [preset, setPreset] = useState<string>(first?.id ?? CUSTOM);
  const [scopes, setScopes] = useState<string[]>(first ? presetScopes(first, env) : []);
  const [ips, setIps] = useState("");
  const [lifetime, setLifetime] = useState<string>("none");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const chosen = catalogue.presets.find((p) => p.id === preset);

  // A new environment or a reopened sheet starts from the first preset again.
  useEffect(() => {
    if (!open) return;
    setName("");
    setPreset(first?.id ?? CUSTOM);
    setScopes(first ? presetScopes(first, env) : []);
    setIps("");
    setLifetime("none");
    setErrors({});
    setFailure("");
  }, [open, env, first]);

  function pick(p: KeyPreset | null) {
    setPreset(p ? p.id : CUSTOM);
    if (p) setScopes(presetScopes(p, env));
    setErrors((current) => ({ ...current, scopes: "" }));
  }

  function toggle(scope: string, on: boolean) {
    // Changing a scope by hand is no longer the preset, and the audit should not say it was.
    setPreset(CUSTOM);
    setScopes((current) => (on ? [...current.filter((s) => s !== scope), scope] : current.filter((s) => s !== scope)));
  }

  async function submit() {
    const local: Record<string, string> = {};
    const trimmed = name.trim();
    if (!trimmed || [...trimmed].length > catalogue.limits.name_length)
      local.name = t("miniapp.keys.error_name", { max: catalogue.limits.name_length });
    if (scopes.length === 0) local.scopes = t("miniapp.keys.error_scopes");
    const list = ipLines(ips);
    if (list.length > catalogue.limits.allowed_ips) local.allowed_ips = t("miniapp.keys.error_ips", { max: catalogue.limits.allowed_ips });
    setErrors(local);
    if (Object.keys(local).length > 0) return;
    setSaving(true);
    setFailure("");
    try {
      const days = lifetime === "none" ? null : Number(lifetime);
      const created = await miniappKeysApi.create(app.id, {
        name: trimmed,
        environment: env,
        ...(chosen ? { preset: chosen.id } : { scopes }),
        ...(list.length ? { allowed_ips: list } : {}),
        ...(days ? { expires_at: expiresAt(days) } : {}),
      });
      onOpenChange(false);
      onCreated(created);
    } catch (err) {
      const byField = issuesByField(issuesOf(err));
      if (Object.keys(byField).length > 0) setErrors(byField);
      setFailure(describeMiniappError(err, t, t("miniapp.keys.create_failed")));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("miniapp.keys.create_title", { env: t(`miniapp.environment.${env}`) })}
      description={t("miniapp.keys.create_subtitle")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={() => onOpenChange(false)}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void submit()}>
            {t("miniapp.keys.create")}
          </Button>
        </div>
      }
    >
      {env === "live" ? <Alert variant="info">{t("miniapp.keys.live_step_up")}</Alert> : null}
      <Input
        label={t("miniapp.keys.name")}
        placeholder="checkout-server"
        maxLength={catalogue.limits.name_length}
        value={name}
        error={errors.name || undefined}
        helperText={t("miniapp.keys.name_hint")}
        onChange={(event) => setName(event.target.value)}
      />
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.keys.preset")}</legend>
        <RadioGroup value={preset} onValueChange={(value) => pick(catalogue.presets.find((p) => p.id === value) ?? null)}>
          {catalogue.presets.map((p) => (
            <RadioItem
              key={p.id}
              value={p.id}
              label={localised(p.label, locale)}
              description={<span className="font-mono text-[11px]">{presetScopes(p, env).join(" ")}</span>}
            />
          ))}
          <RadioItem value={CUSTOM} label={t("miniapp.keys.preset_custom")} />
        </RadioGroup>
      </fieldset>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-foreground">{t("miniapp.keys.scopes")}</legend>
        {catalogue.scopes.map((info) => {
          const blocked = info.live_only && env === "test";
          return (
            <Checkbox
              key={info.scope}
              label={
                <span>
                  <span className="font-mono text-xs">{info.scope}</span> — {localised(info.label, locale)}
                </span>
              }
              description={blocked ? t("miniapp.keys.live_only") : localised(info.description, locale)}
              checked={scopes.includes(info.scope)}
              disabled={blocked}
              onCheckedChange={(on) => toggle(info.scope, on === true)}
            />
          );
        })}
        {errors.scopes ? <p className="text-xs text-danger">{errors.scopes}</p> : null}
      </fieldset>
      <Textarea
        label={t("miniapp.keys.ips")}
        className="[&_textarea]:font-mono [&_textarea]:text-xs"
        minRows={2}
        autoResize
        placeholder={"203.0.113.7\n203.0.113.0/24"}
        value={ips}
        disabled={!catalogue.ip_allowlist_available}
        error={errors.allowed_ips || undefined}
        helperText={
          catalogue.ip_allowlist_available
            ? t("miniapp.keys.ips_hint", { max: catalogue.limits.allowed_ips })
            : t("miniapp.keys.ips_unavailable")
        }
        onChange={(event) => setIps(event.target.value)}
      />
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("miniapp.keys.lifetime")}</p>
        <Select value={lifetime} onValueChange={setLifetime}>
          <SelectTrigger aria-label={t("miniapp.keys.lifetime")} />
          <SelectContent>
            {LIFETIMES.map((days) => (
              <SelectItem key={days ?? "none"} value={days === null ? "none" : String(days)}>
                {days === null ? t("miniapp.keys.no_expiry") : t("miniapp.keys.days", { count: days })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

/** A rename, or where the key may be used from. Its scopes never change: that is a new key. */
function EditKeySheet({
  apiKey,
  app,
  ipAvailable,
  onClose,
  onSaved,
}: {
  apiKey: ApiKey | null;
  app: DevApp;
  ipAvailable: boolean;
  onClose: () => void;
  onSaved: (key: ApiKey) => void;
}) {
  const { t } = useI18n();
  const [name, setName] = useState("");
  const [ips, setIps] = useState("");
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState(apiKey);
  if (apiKey && apiKey !== shown) setShown(apiKey);

  useEffect(() => {
    if (!apiKey) return;
    setName(apiKey.name);
    setIps(apiKey.allowed_ips.join("\n"));
    setFailure("");
  }, [apiKey]);

  const before = useMemo(() => (shown ? shown.allowed_ips.join("\n") : ""), [shown]);

  async function save() {
    if (!shown) return;
    const patch: { name?: string; allowed_ips?: string[] } = {};
    if (name.trim() !== shown.name) patch.name = name.trim();
    const list = ipLines(ips);
    if (list.join("\n") !== ipLines(before).join("\n")) patch.allowed_ips = list;
    if (Object.keys(patch).length === 0) {
      onClose();
      return;
    }
    setSaving(true);
    setFailure("");
    try {
      const saved = await miniappKeysApi.update(app.id, shown.id, patch);
      onClose();
      onSaved(saved);
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={!!apiKey}
      onOpenChange={(open) => !open && onClose()}
      title={t("miniapp.keys.edit_title")}
      description={shown?.client_id}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={onClose}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void save()}>
            {t("miniapp.keys.save")}
          </Button>
        </div>
      }
    >
      <Input label={t("miniapp.keys.name")} value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
      <Textarea
        label={t("miniapp.keys.ips")}
        className="[&_textarea]:font-mono [&_textarea]:text-xs"
        minRows={2}
        autoResize
        value={ips}
        disabled={!ipAvailable}
        helperText={
          ipAvailable
            ? shown?.environment === "live"
              ? t("miniapp.keys.ips_live_step_up")
              : t("miniapp.keys.ips_hint", { max: 20 })
            : t("miniapp.keys.ips_unavailable")
        }
        onChange={(event) => setIps(event.target.value)}
      />
      <p className="text-xs text-muted">{t("miniapp.keys.scopes_fixed")}</p>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

/** A new secret in place of this one, the old one working for the overlap so the new one can be deployed first. */
function RollKeySheet({
  apiKey,
  app,
  maxOverlap,
  defaultOverlap,
  onClose,
  onRolled,
}: {
  apiKey: ApiKey | null;
  app: DevApp;
  maxOverlap: number;
  defaultOverlap: number;
  onClose: () => void;
  onRolled: (key: IssuedKey) => void;
}) {
  const { t } = useI18n();
  const [overlap, setOverlap] = useState(String(defaultOverlap));
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState(apiKey);
  if (apiKey && apiKey !== shown) setShown(apiKey);
  const choices = OVERLAPS.filter((s) => s <= maxOverlap);

  useEffect(() => {
    if (apiKey) {
      setOverlap(String(defaultOverlap));
      setFailure("");
    }
  }, [apiKey, defaultOverlap]);

  async function roll() {
    if (!shown) return;
    setSaving(true);
    setFailure("");
    try {
      const rolled = await miniappKeysApi.roll(app.id, shown.id, Number(overlap));
      onClose();
      onRolled(rolled);
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={!!apiKey}
      onOpenChange={(open) => !open && onClose()}
      title={t("miniapp.keys.roll_title", { name: shown?.name ?? "" })}
      description={t("miniapp.keys.roll_body")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={onClose}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="primary" className="flex-1" loading={saving} onClick={() => void roll()}>
            {t("miniapp.keys.roll")}
          </Button>
        </div>
      }
    >
      {shown?.environment === "live" ? <Alert variant="info">{t("miniapp.keys.live_step_up")}</Alert> : null}
      <div className="space-y-1.5">
        <p className="text-sm font-medium text-foreground">{t("miniapp.keys.overlap")}</p>
        <Select value={overlap} onValueChange={setOverlap}>
          <SelectTrigger aria-label={t("miniapp.keys.overlap")} />
          <SelectContent>
            {choices.map((seconds) => (
              <SelectItem key={seconds} value={String(seconds)}>
                {t(`miniapp.keys.overlap_${seconds}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted">{Number(overlap) === 0 ? t("miniapp.keys.overlap_none_hint") : t("miniapp.keys.overlap_hint")}</p>
      </div>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}

/** Stops the key now, with the reason the audit keeps. Never behind a fresh sign-in. */
function RevokeKeySheet({
  apiKey,
  app,
  onClose,
  onRevoked,
}: {
  apiKey: ApiKey | null;
  app: DevApp;
  onClose: () => void;
  onRevoked: (key: ApiKey) => void;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const [shown, setShown] = useState(apiKey);
  if (apiKey && apiKey !== shown) setShown(apiKey);
  const trimmed = reason.trim();
  const valid = trimmed.length > 0 && [...trimmed].length <= REASON_LIMIT;

  useEffect(() => {
    if (apiKey) {
      setReason("");
      setFailure("");
    }
  }, [apiKey]);

  async function revoke() {
    if (!shown || !valid) return;
    setSaving(true);
    setFailure("");
    try {
      const done = await miniappKeysApi.revoke(app.id, shown.id, trimmed);
      onClose();
      onRevoked(done);
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <StackedSheet
      open={!!apiKey}
      onOpenChange={(open) => !open && onClose()}
      title={t("miniapp.keys.revoke_title", { name: shown?.name ?? "" })}
      description={t("miniapp.keys.revoke_body")}
      footer={
        <div className="flex w-full gap-2">
          <Button variant="outline" className="flex-1" disabled={saving} onClick={onClose}>
            {t("base.action.cancel")}
          </Button>
          <Button variant="destructive" className="flex-1" loading={saving} disabled={!valid} onClick={() => void revoke()}>
            {t("miniapp.keys.revoke")}
          </Button>
        </div>
      }
    >
      <Textarea
        label={t("miniapp.keys.revoke_reason")}
        required
        maxLength={REASON_LIMIT}
        minRows={2}
        autoResize
        value={reason}
        helperText={t("miniapp.review.note_count", { count: [...trimmed].length, limit: REASON_LIMIT })}
        onChange={(event) => setReason(event.target.value)}
      />
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
    </StackedSheet>
  );
}
