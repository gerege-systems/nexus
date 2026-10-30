"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Integration, IntegrationProvider, api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { apiBase } from "@/shared/api/base";
import { useI18n } from "@/shared/i18n";
import {
  Alert,
  Button,
  Checkbox,
  IconButton,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  ConfirmationDialog,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  Skeleton,
  cn,
} from "@gerege-systems/ui";
import { keepTypedInput } from "@/shared/dialog";
import { AdminOnly, useAccess } from "@/shell/permissions";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Code2,
  CreditCard,
  HardDrive,
  Info,
  Landmark,
  Link2,
  Plus,
  RefreshCw,
  Share2,
  ShieldAlert,
  Trash2,
  Unlink,
  Video,
  Webhook,
} from "lucide-react";
import type { Tone } from "@/shared/tones";
import { formatMoment } from "@/shared/datetime";

/**
 * Two kinds of connector share this screen.
 *
 * A webhook or REST endpoint is a URL and a signing secret an operator types
 * in. A Google Drive, Dropbox or Meet connector is an *account*, reached by
 * sending the administrator through the provider's consent screen — so it has
 * no URL field, and the row is not usable until it says Connected.
 */

const PROVIDER_ICONS: Record<IntegrationProvider, React.ReactNode> = {
  webhook: <Webhook />,
  government: <Landmark />,
  payment: <CreditCard />,
  custom_rest: <Code2 />,
  google_drive: <HardDrive />,
  dropbox: <Cloud />,
  google_meet: <Video />,
};

// Each connector in the tone the design gives it.
const PROVIDER_TONES: Record<IntegrationProvider, Tone> = {
  webhook: "violet",
  government: "sky",
  payment: "teal",
  custom_rest: "blue",
  google_drive: "amber",
  dropbox: "sky",
  google_meet: "red",
};

/** A count beside a heading, in a grey pill. */
function Count({ n }: { n: number }) {
  return <span className="rounded-full bg-background-muted px-2 py-0.5 font-mono text-xs font-semibold text-subtle">{n}</span>;
}

const PROVIDER_LABEL_KEYS = {
  webhook: "integrations.type.webhook",
  government: "integrations.type.government_gateway",
  payment: "integrations.type.payment_gateway",
  custom_rest: "integrations.type.custom_rest",
  google_drive: "integrations.type.google_drive",
  dropbox: "integrations.type.dropbox",
  google_meet: "integrations.type.google_meet",
} as const;

const OAUTH_PROVIDERS: IntegrationProvider[] = ["google_drive", "dropbox", "google_meet"];

type ProviderInfo = {
  provider: IntegrationProvider;
  oauth: boolean;
  capabilities: string[];
  available: boolean;
  reason?: string;
  /** The operator's, set once in the admin console for every organisation. */
  platform?: boolean;
  target_url?: string;
};

const emptyForm = {
  // The URL connectors are the platform's (set in the admin console), so what
  // an organisation adds is one of the OAuth ones.
  provider: "google_drive" as IntegrationProvider,
  name: "",
  target_url: "",
  secret_key: "",
  folder: "",
  auto_export: true,
  calendar_id: "",
};

export default function IntegrationsPage() {
  const { t } = useI18n();
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [encryptionReady, setEncryptionReady] = useState(true);
  const [loading, setLoading] = useState(true);
  const { loading: checking, isAdmin } = useAccess();
  const [showModal, setShowModal] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Integration | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState<"all" | "api" | "files">("all");

  const report = useCallback(
    (err: unknown, fallback: string) => {
      const message = describeError(err, t, fallback);
      setBanner({ kind: "error", text: message });
    },
    [t],
  );

  // Where the operator sets the OAuth clients (setup.ConsoleURL), for the
  // notice below; empty when the server does not say.
  const [consoleURL, setConsoleURL] = useState("");
  useEffect(() => {
    fetch(`${apiBase()}/setup/status`)
      .then((res) => (res.ok ? res.json() : null))
      .then((status: { console_url?: string } | null) => setConsoleURL(status?.console_url ?? ""))
      .catch(() => setConsoleURL(""));
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [list, catalog] = await Promise.all([api.getIntegrations(), api.getIntegrationProviders()]);
      setIntegrations(list || []);
      setProviders(catalog.providers || []);
      setEncryptionReady(catalog.encryption_configured);
    } catch (err) {
      // Reported rather than swallowed: an empty list reads as "you have no
      // integrations" to a member who simply is not allowed to see them.
      report(err, t("integrations.message.load_failed"));
    } finally {
      setLoading(false);
    }
  }, [report, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // The OAuth callback returns the browser here with the outcome in the query.
  // Reading it once and clearing it keeps a reload from repeating the banner.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    if (!connected) return;
    if (connected === "1") {
      setBanner({ kind: "ok", text: t("integrations.message.connected", { name: params.get("name") || "" }) });
    } else {
      setBanner({ kind: "error", text: params.get("reason") || t("integrations.message.connect_failed") });
    }
    window.history.replaceState({}, "", window.location.pathname);
  }, [t]);

  const providerInfo = (provider: IntegrationProvider) => providers.find((p) => p.provider === provider);
  const isOAuth = OAUTH_PROVIDERS.includes(form.provider);
  const selected = providerInfo(form.provider);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBanner(null);
    setBusy("create");
    try {
      const config: Record<string, string> = {};
      if (form.provider === "google_drive" && form.folder) config.folder_id = form.folder;
      if (form.provider === "dropbox" && form.folder) config.folder_path = form.folder;
      if (form.provider === "google_meet" && form.calendar_id) config.calendar_id = form.calendar_id;
      if (form.provider === "google_drive" || form.provider === "dropbox") {
        config.auto_export = String(form.auto_export);
      }

      await api.registerIntegration({
        provider: form.provider,
        name: form.name,
        target_url: isOAuth ? undefined : form.target_url,
        secret_key: isOAuth ? undefined : form.secret_key || undefined,
        config,
      });
      setShowModal(false);
      setForm(emptyForm);
      await loadData();
    } catch (err) {
      report(err, t("integrations.message.register_failed"));
    } finally {
      setBusy(null);
    }
  }

  async function handleConnect(item: Integration) {
    setBusy(item.id);
    try {
      const { authorization_url } = await api.connectIntegration(item.id);
      // A full navigation, not a popup: the consent screen is the provider's
      // own page and some of them refuse to render inside a frame.
      window.location.assign(authorization_url);
    } catch (err) {
      report(err, t("integrations.message.connect_failed"));
      setBusy(null);
    }
  }

  async function handleDisconnect(item: Integration) {
    setBusy(item.id);
    try {
      await api.disconnectIntegration(item.id);
      await loadData();
    } catch (err) {
      report(err, t("integrations.message.disconnect_failed"));
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete(item: Integration) {
    setBusy(item.id);
    try {
      await api.deleteIntegration(item.id);
      await loadData();
    } catch (err) {
      report(err, t("integrations.message.delete_failed"));
    } finally {
      setBusy(null);
    }
  }

  // The endpoints behind this screen are administrator-only, so a member
  // without those rights is told as much rather than shown an empty list.
  if (!checking && !isAdmin) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5">
            <Share2 />
          </span>
          {t("integrations.view.title")}
        </h1>
        <AdminOnly />
      </div>
    );
  }

  const known = (Object.keys(PROVIDER_LABEL_KEYS) as IntegrationProvider[]).filter((provider) => providerInfo(provider));
  const shownProviders = known.filter((provider) => filter === "all" || (filter === "files") === OAUTH_PROVIDERS.includes(provider));
  const connectedCount = integrations.filter(
    (item) => item.status === "ACTIVE" && !item.last_error && (!OAUTH_PROVIDERS.includes(item.provider) || item.connected),
  ).length;
  const readyCount = known.filter((provider) => providerInfo(provider)?.available).length;
  const unconfiguredCount = known.length - readyCount;
  const note = t("integrations.message.platform_note", { who: "{who}" }).split("{who}");
  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <p className="text-[11px] font-extrabold tracking-[0.1em] text-accent-subtle-foreground uppercase">
            {t("integrations.view.eyebrow")}
          </p>
          <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
            <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5">
              <Share2 />
            </span>
            {t("integrations.view.title")}
          </h1>
          <p className="text-sm text-subtle">{t("integrations.view.subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <IconButton variant="outline" aria-label={t("base.action.retry")} icon={<RefreshCw />} onClick={() => void loadData()} />
          <Button leadingIcon={<Plus />} onClick={() => setShowModal(true)}>
            {t("integrations.action.create")}
          </Button>
        </div>
      </header>

      {banner && (
        <Alert variant={banner.kind === "ok" ? "success" : "danger"} live>
          {banner.text}
        </Alert>
      )}

      {/* Without a key the server refuses to store a credential, so say that
          here rather than letting the save fail with the same message. */}
      {!encryptionReady && (
        <section
          role="alert"
          className="tone-amber flex flex-wrap items-center gap-4 rounded-[20px] border border-[var(--tone-line)] bg-[#fff8ec] px-5 py-4 dark:bg-[var(--tone-soft)]"
        >
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-[var(--tone-line)] bg-surface text-[var(--tone-fg)] [&>svg]:size-5"
          >
            <AlertTriangle />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <b className="text-sm text-[#7a4700] dark:text-[var(--tone-ink)]">{t("integrations.message.encryption_title")}</b>
            <span className="text-xs leading-normal text-[var(--tone-ink)]">
              {t("integrations.message.encryption_body", { key: "{key}" })
                .split("{key}")
                .flatMap((part, i) =>
                  i
                    ? [
                        <code
                          key={i}
                          className="rounded-[5px] border border-[var(--tone-line)] bg-surface px-1.5 py-px font-mono text-[11px] font-semibold"
                        >
                          INTEGRATION_ENCRYPTION_KEY
                        </code>,
                        part,
                      ]
                    : [part],
                )}
            </span>
          </span>
          {consoleURL ? (
            <a
              href={consoleURL}
              className="inline-flex h-9 items-center rounded-full border border-[var(--tone-line)] bg-surface px-3.5 text-sm font-bold whitespace-nowrap text-[var(--tone-ink)]"
            >
              {t("integrations.action.console_long")}
            </a>
          ) : null}
        </section>
      )}

      {!loading && known.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              ["teal", <CheckCircle2 key="i" />, connectedCount, t("integrations.stat.connected")],
              ["blue", <Link2 key="i" />, readyCount, t("integrations.stat.ready")],
              ["amber", <AlertCircle key="i" />, unconfiguredCount, t("integrations.stat.unconfigured")],
            ] as [Tone, React.ReactNode, number, string][]
          ).map(([tone, icon, value, label]) => (
            <span
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-[18px] border border-[var(--tone-line)] bg-[var(--tone-soft)] px-4 py-3.5",
                `tone-${tone}`,
              )}
            >
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full bg-surface text-[var(--tone-fg)] [&>svg]:size-[18px]"
              >
                {icon}
              </span>
              <span className="flex flex-col gap-0.5">
                <b className="text-xl leading-none text-foreground">{value}</b>
                <span className="text-xs text-muted">{label}</span>
              </span>
            </span>
          ))}
        </div>
      )}

      {/* Every connector this platform knows, as a card: ready ones open the
          form already set to them; the ones still waiting for the platform's
          client say so and point at the console where it is set. */}
      {!loading && known.length > 0 && (
        <section className="overflow-hidden rounded-3xl border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <span className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-foreground">{t("integrations.view.catalog_title")}</h2>
              <Count n={known.length} />
            </span>
            <span className="flex gap-1 rounded-full border border-line bg-surface p-1" role="group">
              {(["all", "api", "files"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                  className={cn(
                    "h-8 rounded-full px-3.5 text-sm",
                    filter === value
                      ? "bg-accent-soft font-bold text-accent-subtle-foreground"
                      : "font-semibold text-muted hover:text-foreground",
                  )}
                >
                  {t(`integrations.filter.${value}`)}
                </button>
              ))}
            </span>
          </div>
          {unconfiguredCount > 0 && (
            <p className="mx-5 mt-4 flex items-center gap-2.5 rounded-[14px] border border-dashed border-[#dce2ef] bg-background-subtle px-3.5 py-3 text-xs leading-normal text-subtle dark:border-line-strong">
              <Info className="org-faint size-4 shrink-0" aria-hidden />
              <span>
                {note[0]}
                <b className="text-foreground">{t("integrations.message.platform_admin")}</b>
                {note[1]}
              </span>
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 px-5 pt-4 pb-5 sm:grid-cols-2 xl:grid-cols-4">
            {shownProviders.map((provider) => {
              const info = providerInfo(provider)!;
              const count = integrations.filter((item) => item.provider === provider).length;
              const files = OAUTH_PROVIDERS.includes(provider);
              return (
                <div key={provider} className="flex min-h-[178px] flex-col gap-3 rounded-[18px] border border-line p-4">
                  <span className="flex items-start justify-between gap-2">
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-11 place-items-center rounded-[13px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5",
                        `tone-${PROVIDER_TONES[provider]}`,
                      )}
                    >
                      {PROVIDER_ICONS[provider]}
                    </span>
                    <span className="flex items-center gap-1.5 rounded-full bg-[#f4f6fa] px-[9px] py-1 text-[11px] font-bold text-subtle dark:bg-background-muted">
                      <i aria-hidden className={cn("size-1.5 rounded-full", info.available ? "bg-[#0f9e8a]" : "bg-[#e58a00]")} />
                      {info.available
                        ? info.platform
                          ? t("integrations.state.platform")
                          : t("integrations.state.ready")
                        : t("integrations.state.unconfigured")}
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <b className="text-sm text-foreground">{t(PROVIDER_LABEL_KEYS[provider])}</b>
                    <span className="text-xs leading-normal text-subtle">{t(`integrations.desc.${provider}`)}</span>
                    {count > 0 && (
                      <span className="text-xs font-semibold text-[#0b7a6b]">
                        {t("integrations.message.configured_count", { count: String(count) })}
                      </span>
                    )}
                  </span>
                  <span className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                    {info.platform && info.available ? (
                      <span className="org-faint min-w-0 truncate font-mono" title={info.target_url}>
                        {info.target_url}
                      </span>
                    ) : (
                      <span className="org-faint">{t(files ? "integrations.filter.files" : "integrations.filter.api")}</span>
                    )}
                    {!info.available ? (
                      consoleURL ? (
                        <a href={consoleURL} className="shrink-0 font-bold text-accent">
                          {t("integrations.action.console")}
                        </a>
                      ) : null
                    ) : !info.platform ? (
                      <button
                        type="button"
                        className="shrink-0 font-bold text-accent"
                        onClick={() => {
                          setForm({ ...emptyForm, provider });
                          setShowModal(true);
                        }}
                      >
                        {t("integrations.action.add_arrow")}
                      </button>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-3xl border border-line bg-surface">
        <div className="flex items-center gap-2.5 border-b border-line px-5 py-4">
          <h2 className="text-base font-bold text-foreground">{t("integrations.view.registered_title")}</h2>
          {!loading && <Count n={integrations.length} />}
        </div>
        {loading ? (
          <div className="space-y-3 p-5" role="status" aria-live="polite" aria-busy="true">
            <span className="sr-only">{t("integrations.message.loading")}</span>
            {Array.from({ length: 4 }, (_, row) => (
              <div key={row} className="flex items-center gap-3">
                <Skeleton variant="circle" className="size-4 shrink-0" />
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-24 shrink-0" />
              </div>
            ))}
          </div>
        ) : integrations.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-9 text-center">
            <span aria-hidden className="grid size-[52px] place-items-center rounded-2xl bg-accent-soft text-accent [&>svg]:size-6">
              <Share2 />
            </span>
            <b className="text-base text-foreground">{t("integrations.message.empty")}</b>
            <span className="max-w-[460px] text-sm leading-[1.55] text-subtle">{t("integrations.message.empty_hint")}</span>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="motion-press mt-1 inline-flex h-10 items-center gap-2 rounded-full bg-accent-soft px-[18px] text-sm font-bold text-accent-subtle-foreground [&>svg]:size-4"
            >
              <Plus aria-hidden />
              {t("integrations.action.add_first")}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
            {integrations.map((item) => {
              const oauth = OAUTH_PROVIDERS.includes(item.provider);
              // A connector that is switched on but whose last attempt failed is
              // shown as failing without being shown as off: the server keeps
              // trying it, and the two states have different remedies. status is
              // the administrator's switch; last_error is how it went.
              const health = item.status !== "ACTIVE" ? "off" : item.last_error ? "failing" : "ok";
              return (
                <div key={item.id} className="flex flex-col justify-between gap-3 rounded-[18px] border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-11 shrink-0 place-items-center rounded-[13px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5",
                          `tone-${PROVIDER_TONES[item.provider]}`,
                        )}
                      >
                        {PROVIDER_ICONS[item.provider]}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-bold text-foreground">{item.name}</h3>
                        <span className="text-xs text-subtle">{t(PROVIDER_LABEL_KEYS[item.provider])}</span>
                      </div>
                    </div>
                    <span
                      className={cn(
                        "flex shrink-0 items-center gap-1.5 rounded-full bg-[var(--tone-soft)] px-[9px] py-1 text-[11px] font-bold text-[var(--tone-ink)]",
                        health === "ok" ? "tone-teal" : health === "failing" ? "tone-red" : "tone-amber",
                      )}
                    >
                      {health === "ok" ? (
                        <CheckCircle2 className="size-3.5" aria-hidden />
                      ) : health === "failing" ? (
                        <AlertTriangle className="size-3.5" aria-hidden />
                      ) : (
                        <ShieldAlert className="size-3.5" aria-hidden />
                      )}
                      {health === "failing" ? "ERROR" : item.status}
                    </span>
                  </div>

                  <div className="space-y-1 rounded-[12px] border border-line bg-background-subtle p-2.5 text-xs text-subtle">
                    {oauth ? (
                      <div className="truncate">
                        {item.connected
                          ? t("integrations.field.connected_account") + ": " + (item.account_label || "—")
                          : t("integrations.message.not_connected")}
                      </div>
                    ) : (
                      <div className="truncate font-mono">{item.target_url}</div>
                    )}
                    {item.config?.auto_export === "true" && <div className="text-success">{t("integrations.message.auto_export_on")}</div>}
                    {item.last_ping_at && (
                      <div className="flex items-center gap-1">
                        <Activity className="size-3" />
                        {formatMoment(item.last_ping_at)}
                      </div>
                    )}
                    {item.last_error && <div className="wrap-break-word text-danger">{item.last_error}</div>}
                  </div>

                  <div className="flex items-center gap-2">
                    {oauth &&
                      (item.connected ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          loading={busy === item.id}
                          leadingIcon={<Unlink />}
                          onClick={() => void handleDisconnect(item)}
                        >
                          {t("integrations.action.disconnect")}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          className="flex-1"
                          loading={busy === item.id}
                          leadingIcon={<Link2 />}
                          onClick={() => void handleConnect(item)}
                        >
                          {t("integrations.action.connect")}
                        </Button>
                      ))}
                    <IconButton
                      variant="outline"
                      size="sm"
                      className="text-danger hover:bg-danger-soft"
                      disabled={busy === item.id}
                      aria-label={t("base.action.delete")}
                      icon={<Trash2 />}
                      onClick={() => setDeleting(item)}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {deleting && (
        <ConfirmationDialog
          open
          title={deleting.name}
          description={t("integrations.message.confirm_delete", { name: deleting.name })}
          confirmLabel={t("base.action.delete")}
          confirmVariant="destructive"
          onOpenChange={(open) => {
            if (!open) setDeleting(null);
          }}
          cancelLabel={t("base.action.cancel")}
          onConfirm={() => {
            const item = deleting;
            setDeleting(null);
            void handleDelete(item);
          }}
        />
      )}

      {showModal && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setShowModal(false);
          }}
        >
          <DialogContent {...keepTypedInput()} showClose={false} className="max-h-[90dvh] overflow-y-auto" aria-describedby={undefined}>
            <DialogHeader>
              <DialogTitle>{t("integrations.view.create_title")}</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="integration-provider" className="text-sm font-medium text-foreground">
                  {t("integrations.field.type")}
                </label>
                <Select value={form.provider} onValueChange={(provider) => setForm({ ...form, provider: provider as IntegrationProvider })}>
                  <SelectTrigger id="integration-provider" />
                  <SelectContent>
                    {(Object.keys(PROVIDER_LABEL_KEYS) as IntegrationProvider[])
                      .filter((provider) => {
                        const info = providerInfo(provider);
                        return !!info && !info.platform;
                      })
                      .map((provider) => {
                        const info = providerInfo(provider);
                        return (
                          <SelectItem key={provider} value={provider} disabled={info ? !info.available : false}>
                            {t(PROVIDER_LABEL_KEYS[provider])}
                            {info && !info.available ? " — " + t("integrations.state.unavailable") : ""}
                          </SelectItem>
                        );
                      })}
                  </SelectContent>
                </Select>
                {selected && !selected.available && <p className="text-xs text-warning">{selected.reason}</p>}
              </div>

              <Input
                label={`${t("integrations.field.name")} *`}
                placeholder={t("integrations.field.name_placeholder")}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />

              {!isOAuth && (
                <>
                  <Input
                    type="url"
                    label={`${t("integrations.field.target_url")} *`}
                    placeholder="https://api.example.com/webhooks"
                    value={form.target_url}
                    onChange={(e) => setForm({ ...form, target_url: e.target.value })}
                    required
                  />
                  <Input
                    type="password"
                    label={t("integrations.field.secret")}
                    placeholder={t("integrations.field.secret_placeholder")}
                    value={form.secret_key}
                    onChange={(e) => setForm({ ...form, secret_key: e.target.value })}
                  />
                </>
              )}

              {(form.provider === "google_drive" || form.provider === "dropbox") && (
                <>
                  <Input
                    label={form.provider === "google_drive" ? t("integrations.field.drive_folder") : t("integrations.field.dropbox_folder")}
                    placeholder={
                      form.provider === "google_drive"
                        ? t("integrations.field.drive_folder_placeholder")
                        : t("integrations.field.dropbox_folder_placeholder")
                    }
                    value={form.folder}
                    onChange={(e) => setForm({ ...form, folder: e.target.value })}
                  />
                  <Checkbox
                    checked={form.auto_export}
                    onCheckedChange={(checked) => setForm({ ...form, auto_export: checked === true })}
                    label={t("integrations.field.auto_export")}
                  />
                </>
              )}

              {form.provider === "google_meet" && (
                <Input
                  label={t("integrations.field.calendar_id")}
                  placeholder="primary"
                  value={form.calendar_id}
                  onChange={(e) => setForm({ ...form, calendar_id: e.target.value })}
                  helperText={t("integrations.message.meet_via_calendar")}
                />
              )}

              {isOAuth && <p className="text-xs text-muted">{t("integrations.message.connect_after_save")}</p>}

              <div className="flex items-center gap-2 pt-2">
                <Button type="button" variant="secondary" className="w-1/2" onClick={() => setShowModal(false)}>
                  {t("base.action.cancel")}
                </Button>
                <Button type="submit" className="w-1/2" loading={busy === "create"}>
                  {t("integrations.action.register")}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
