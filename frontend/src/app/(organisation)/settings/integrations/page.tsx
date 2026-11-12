"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useResource } from "@/shared/hooks/use-resource";
import { Integration, IntegrationProvider, api } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { setupStatus } from "@/shared/setup";
import { useI18n } from "@/shared/i18n";
import { Alert, IconButton, cn } from "@gerege-systems/ui";
import { AdminOnly, useAccess } from "@/shell/permissions";
import { useAccess as useIdentity } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Cloud,
  Code2,
  CreditCard,
  HardDrive,
  Info,
  Landmark,
  FolderOpen,
  Link2,
  RefreshCw,
  Share2,
  Sparkles,
  Unlink,
  Video,
  Webhook,
} from "lucide-react";
import type { Tone } from "@/shared/tones";
import { DriveFilesDialog } from "@/features/integrations/drive-files-dialog";
import { TokenHubBalance } from "@/features/integrations/tokenhub";

const TILE =
  "flex items-center justify-center gap-2 min-h-12 rounded-xl border border-line bg-surface px-3 py-3 text-sm font-bold touch-manipulation text-foreground transition-colors hover:border-accent/40 hover:bg-accent-soft disabled:opacity-60";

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
  tokenhub: <Sparkles />,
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
  tokenhub: "violet",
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
  google_meet: "integrations.type.google_meet",
  dropbox: "integrations.type.dropbox",
  tokenhub: "integrations.type.tokenhub",
} as const;

// The account connectors, all reached through the provider's consent screen (OAuth).
const OAUTH_PROVIDERS: IntegrationProvider[] = ["google_drive", "dropbox", "google_meet", "tokenhub"];
// The connectors offered for now: the files and meetings ones. The API ones (webhook, government,
// payment, REST) stay in the code, hidden, until they are offered again.
const OFFERED = OAUTH_PROVIDERS;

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

export default function IntegrationsPage() {
  const { t } = useI18n();
  const { loading: checking, isAdmin } = useAccess();
  // A person's own connectors in their home: theirs to manage without an administrator.
  const ownHome = isHome({ kind: useIdentity().me?.workspace_kind });
  const [banner, setBanner] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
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
    setupStatus()
      .then((status) => setConsoleURL(status?.console_url ?? ""))
      .catch(() => setConsoleURL(""));
  }, []);

  const {
    data: { integrations, providers, encryptionReady },
    loading,
    reload: loadData,
  } = useResource<{ integrations: Integration[]; providers: ProviderInfo[]; encryptionReady: boolean }>(
    async () => {
      const [list, catalog] = await Promise.all([api.getIntegrations(), api.getIntegrationProviders()]);
      return { integrations: list || [], providers: catalog.providers || [], encryptionReady: catalog.encryption_configured };
    },
    {
      initial: { integrations: [], providers: [], encryptionReady: true },
      // Reported rather than swallowed: an empty list reads as "you have no
      // integrations" to a member who simply is not allowed to see them.
      onError: (err) => report(err, t("integrations.message.load_failed")),
    },
  );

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

  // «Холбох»: no form. The connector is registered under its own name (an unconnected one is
  // reused rather than doubled), then the browser goes to the provider's consent screen.
  async function connectNow(provider: IntegrationProvider) {
    setBanner(null);
    setBusy(provider);
    try {
      const waiting = integrations.find((item) => item.provider === provider && !item.connected);
      const files = provider === "google_drive" || provider === "dropbox";
      const target =
        waiting ??
        (await api.registerIntegration({
          provider,
          name: t(PROVIDER_LABEL_KEYS[provider]),
          config: files ? { auto_export: "true" } : {},
        }));
      const { authorization_url } = await api.connectIntegration(target.id);
      window.location.assign(authorization_url);
    } catch (err) {
      report(err, t("integrations.message.connect_failed"));
      setBusy(null);
    }
  }

  // The connected Drive whose files dialog is open.
  const [driveOpen, setDriveOpen] = useState<string | null>(null);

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

  // The endpoints behind this screen are administrator-only, so a member
  // without those rights is told as much rather than shown an empty list.
  if (!checking && !isAdmin && !ownHome) {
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

  const known = (Object.keys(PROVIDER_LABEL_KEYS) as IntegrationProvider[]).filter(
    (provider) => OFFERED.includes(provider) && providerInfo(provider),
  );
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
          className="tone-amber flex flex-wrap items-center gap-4 rounded-[20px] border border-[var(--tone-line)] bg-warning-soft px-5 py-4 dark:bg-[var(--tone-soft)]"
        >
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-[12px] border border-[var(--tone-line)] bg-surface text-[var(--tone-fg)] [&>svg]:size-5"
          >
            <AlertTriangle />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <b className="text-sm text-warning-text dark:text-[var(--tone-ink)]">{t("integrations.message.encryption_title")}</b>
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
            <span
              className={cn("flex gap-1 rounded-full border border-line bg-surface p-1", OFFERED === OAUTH_PROVIDERS && "hidden")}
              role="group"
            >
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
            <p className="mx-5 mt-4 flex items-center gap-2.5 rounded-[14px] border border-dashed border-line bg-background-subtle px-3.5 py-3 text-xs leading-normal text-subtle dark:border-line-strong">
              <Info className="org-faint size-4 shrink-0" aria-hidden />
              <span>
                {note[0]}
                <b className="text-foreground">{t("integrations.message.platform_admin")}</b>
                {note[1]}
              </span>
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 px-5 pt-4 pb-5 md:grid-cols-3">
            {shownProviders.map((provider) => {
              const info = providerInfo(provider)!;
              const files = OAUTH_PROVIDERS.includes(provider);
              // The card is the button: pressed, it connects; connected, it says so and offers to let go.
              const linked = integrations.find((item) => item.provider === provider && item.connected);
              // Not set up by the operator (no OAuth client): shown, but inactive.
              const pressable = !linked && !info.platform && info.available;
              const Card = pressable ? "button" : "div";
              return (
                <Card
                  key={provider}
                  {...(pressable ? { type: "button" as const, disabled: busy === provider, onClick: () => void connectNow(provider) } : {})}
                  className={cn(
                    "flex min-h-[178px] flex-col gap-3 rounded-[18px] border border-line p-4 text-start",
                    pressable &&
                      "cursor-pointer outline-none hover:border-accent/30 hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
                    linked && "border-success-border",
                    !linked && !info.available && "opacity-55",
                  )}
                >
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
                    <span className="flex items-center gap-1.5 rounded-full bg-background-subtle px-[9px] py-1 text-[11px] font-bold text-subtle dark:bg-background-muted">
                      <i
                        aria-hidden
                        className={cn("size-1.5 rounded-full", linked || info.available ? "bg-success-solid" : "bg-warning-solid")}
                      />
                      {linked
                        ? t("integrations.state.connected")
                        : info.available
                          ? info.platform
                            ? t("integrations.state.platform")
                            : t("integrations.state.ready")
                          : t("integrations.state.unconfigured")}
                    </span>
                  </span>
                  <span className="flex flex-col gap-1">
                    <b className="text-sm text-foreground">{t(PROVIDER_LABEL_KEYS[provider])}</b>
                    <span className="text-xs leading-normal text-subtle">{t(`integrations.desc.${provider}`)}</span>
                    {linked?.account_label && (
                      <span className="truncate text-xs font-semibold text-success-text">{linked.account_label}</span>
                    )}
                    {linked?.provider === "tokenhub" && <TokenHubBalance id={linked.id} />}
                  </span>
                  {linked ? (
                    // Connected: the card's own actions, as large tiles side by side.
                    <span className="mt-auto grid auto-cols-fr grid-flow-col gap-2">
                      {linked.provider === "google_drive" && (
                        <button type="button" className={TILE} onClick={() => setDriveOpen(linked.id)}>
                          <FolderOpen aria-hidden className="size-4.5 text-accent" />
                          {t("integrations.drive.files")}
                        </button>
                      )}
                      <button
                        type="button"
                        className={cn(TILE, "text-danger-text hover:border-danger-border hover:bg-danger-soft")}
                        disabled={busy === linked.id}
                        onClick={() => void handleDisconnect(linked)}
                      >
                        <Unlink aria-hidden className="size-4.5" />
                        {t("integrations.action.disconnect")}
                      </button>
                    </span>
                  ) : (
                    <span className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
                      {info.platform && info.available ? (
                        <span className="org-faint min-w-0 truncate font-mono" title={info.target_url}>
                          {info.target_url}
                        </span>
                      ) : (
                        <span className="org-faint">
                          {provider === "tokenhub" ? "AI" : t(files ? "integrations.filter.files" : "integrations.filter.api")}
                        </span>
                      )}
                      {pressable ? (
                        <span className="shrink-0 font-bold text-accent">
                          {files ? `${t("integrations.action.connect")} →` : t("integrations.action.add_arrow")}
                        </span>
                      ) : null}
                    </span>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}
      <DriveFilesDialog integrationID={driveOpen} onClose={() => setDriveOpen(null)} />
    </div>
  );
}
