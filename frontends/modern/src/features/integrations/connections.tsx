"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The account connectors, each a row: its mark, name and state, «Холбох» or «Салгах». Every one is an
// account reached through the provider's consent screen (OAuth), so there is no form: «Холбох» registers
// it under its own name and sends the browser there; the callback returns it to the screen it began on
// (backend integration.screenFor) with the outcome in the query. «Файлын сан» draws the files ones
// «Холболт» (ConnectionsScreen) draws the files and meetings ones — their files are «Файлын сан»'s (./storage) —
// and the assistant's «Холболт» Token Hub (features/work/connectors).

import { useEffect, useState, type ReactNode } from "react";
import { Cloud, HardDrive, Link2, Sparkles, Video } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { describeError } from "@/shared/api/error";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { AdminOnly } from "@/shell/permissions";
import { ScreenTitle } from "@/shell/page-header";
import { isHome } from "@/shell/workspace-kind.mjs";
import { integrationsApi, type Integration, type IntegrationProvider } from "./api";
import { TokenHubBalance } from "./tokenhub";
import { StorageSection } from "./storage";
import { BoardSide, SideFacts, SideNote } from "@/shared/board-side";

type Offered = "google_drive" | "dropbox" | "google_meet" | "tokenhub";

const MARK: Record<Offered, ReactNode> = {
  google_drive: <HardDrive />,
  dropbox: <Cloud />,
  google_meet: <Video />,
  tokenhub: <Sparkles />,
};
const TONE: Record<Offered, string> = { google_drive: "amber", dropbox: "sky", google_meet: "red", tokenhub: "violet" };
const LABEL = {
  google_drive: "integrations.type.google_drive",
  dropbox: "integrations.type.dropbox",
  google_meet: "integrations.type.google_meet",
  tokenhub: "integrations.type.tokenhub",
} as const;

/**
 * Who may connect: an organisation's administrator, or the person in their own home
 * (auth.RequireAdminOrOwnHome); null until the session is known.
 */
export function useMayConnect(): boolean | null {
  const { me, isAdmin } = useAccess();
  return me ? isAdmin || isHome({ kind: me.workspace_kind }) : null;
}

/** The connectors named, as rows; `list` is the workspace's connectors, read by the screen. */
export function Connections({ providers, list, onChanged }: { providers: Offered[]; list: Integration[] | null; onChanged: () => void }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState("");
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const catalog = useResource(() => integrationsApi.getIntegrationProviders().then((r) => r.providers ?? []), {
    initial: null as { provider: IntegrationProvider; available: boolean }[] | null,
  });

  // The callback's outcome, read once and cleared so a reload does not repeat it.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    if (!connected) return;
    setBanner(
      connected === "1"
        ? { ok: true, text: t("integrations.message.connected", { name: params.get("name") || "" }) }
        : { ok: false, text: params.get("reason") || t("integrations.message.connect_failed") },
    );
    window.history.replaceState({}, "", window.location.pathname);
  }, [t]);

  const fail = (error: unknown, fallback: string) => setBanner({ ok: false, text: describeError(error, t, fallback) });
  const connect = async (provider: Offered) => {
    setBanner(null);
    setBusy(provider);
    try {
      // An unconnected one is reused rather than doubled.
      const waiting = list?.find((item) => item.provider === provider && !item.connected);
      const files = provider === "google_drive" || provider === "dropbox";
      const target =
        waiting ??
        (await integrationsApi.registerIntegration({
          provider,
          name: t(LABEL[provider]),
          config: files ? { auto_export: "true" } : {},
        }));
      window.location.assign((await integrationsApi.connectIntegration(target.id)).authorization_url);
    } catch (error) {
      fail(error, t("integrations.message.connect_failed"));
      setBusy("");
    }
  };
  const disconnect = async (item: Integration) => {
    setBusy(item.id);
    try {
      await integrationsApi.disconnectIntegration(item.id);
      onChanged();
    } catch (error) {
      fail(error, t("integrations.message.disconnect_failed"));
    } finally {
      setBusy("");
    }
  };

  if (list === null || catalog.data === null) return <Skeleton className="h-32" />;
  const shown = providers.filter((p) => catalog.data!.some((c) => c.provider === p));
  return (
    <div className="flex flex-col gap-3">
      {banner ? (
        <Alert variant={banner.ok ? "success" : "danger"} live>
          {banner.text}
        </Alert>
      ) : null}
      <div className="flex items-center justify-between gap-3 border-t border-line pt-3">
        <b className="text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-foreground uppercase">
          {t("integrations.view.section", { n: shown.length })}
        </b>
        <small className="text-[length:var(--t-12)] text-muted-foreground">
          {t("integrations.view.connected_n", { n: shown.filter((p) => list.some((i) => i.provider === p && i.connected)).length })}
        </small>
      </div>
      {/* Each a card (esign's): the mark on a soft tile, the name, its state; the button inside it. */}
      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 @xl:grid-cols-2 @4xl:grid-cols-3">
        {shown.map((provider) => {
          const available = catalog.data!.find((c) => c.provider === provider)?.available;
          const linked = list.find((item) => item.provider === provider && item.connected);
          return (
            <li
              key={provider}
              className={cn(
                "flex min-h-[72px] items-center gap-3 rounded-[var(--r-card)] border border-line bg-surface px-4 py-3",
                !linked && !available && "opacity-55",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-10 shrink-0 place-items-center rounded-[10px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&>svg]:size-5",
                  `tone-${TONE[provider]}`,
                )}
              >
                {MARK[provider]}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <b className="truncate text-sm text-foreground">{t(LABEL[provider])}</b>
                {linked ? (
                  <span className="truncate text-xs font-semibold text-success-text">
                    {linked.account_label || t("integrations.state.connected")}
                  </span>
                ) : (
                  <span className="line-clamp-2 text-xs text-subtle">
                    {available ? t(`integrations.desc.${provider}`) : t("integrations.state.unconfigured")}
                  </span>
                )}
                {linked?.provider === "tokenhub" ? <TokenHubBalance id={linked.id} /> : null}
              </span>
              {linked ? (
                <Button size="sm" variant="outline" loading={busy === linked.id} onClick={() => void disconnect(linked)}>
                  {t("integrations.action.disconnect")}
                </Button>
              ) : available ? (
                <Button size="sm" loading={busy === provider} onClick={() => void connect(provider)}>
                  {t("integrations.action.connect")}
                </Button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** «Холболт»: Google Drive, Dropbox and Meet, each a row to connect or let go. */
export function ConnectionsScreen() {
  const { t } = useI18n();
  const may = useMayConnect();
  const list = useResource(() => integrationsApi.getIntegrations(), { initial: null as Integration[] | null });
  return (
    <div className="@container flex flex-col gap-5">
      <ScreenTitle icon={<Link2 />} title={t("integrations.view.title")} subtitle={t("integrations.view.subtitle")} />
      {may === false ? (
        <AdminOnly />
      ) : (
        <>
          <Connections providers={["google_drive", "dropbox", "google_meet"]} list={list.data} onChanged={() => void list.reload()} />
          {/* The connected Drives' files, under the accounts they come from: one screen (esign's «Connections and files»). */}
          <StorageSection list={list.data} />
        </>
      )}
      <BoardSide title={t("integrations.view.title")} sub={t("board.side.glance")}>
        <SideFacts
          rows={(list.data ?? []).map((i) => [
            i.name,
            t(i.connected && i.status === "ACTIVE" ? "board.side.connected" : "board.side.not_connected"),
            !(i.connected && i.status === "ACTIVE"),
          ])}
        />
        <SideNote>{t("board.side.connections_note")}</SideNote>
      </BoardSide>
    </div>
  );
}
