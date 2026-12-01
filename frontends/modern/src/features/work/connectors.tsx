"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Plug, Plus, Trash2 } from "lucide-react";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { api, type WorkConnector } from "@/shell/api";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { Connections, useMayConnect } from "@/features/integrations/connections";
import { integrationsApi, type Integration } from "@/features/integrations/api";
import { useResource } from "@/shared/hooks/use-resource";
import { Failure, Switch, WorkScreen, ui } from "./screen";

type Tab = "market" | "installed";
const CATEGORIES = ["system", "communication", "design", "project", "knowledge", "developer", "payments"] as const;
const CALLBACK = "/work/connectors/callback";

/**
 * «Холболт» (/work/connectors, backend person/connectors.go): other services
 * the assistant may use — their own MCP servers, signed in to with their OAuth
 * — and MCP addresses of the person's own. The market, grouped; what is
 * installed, to switch off or remove.
 */
export function WorkConnectors() {
  const { t, locale } = useI18n();
  const id = useId();
  const [items, setItems] = useState<WorkConnector[] | null>(null);
  const [tab, setTab] = useState<Tab>("market");
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState({ name: "", url: "", token: "" });
  const [failure, setFailure] = useState("");
  // Token Hub, the AI's tokens: the workspace's connector (features/integrations), shown to whoever may connect it.
  const mayConnect = useMayConnect();
  const linked = useResource(() => (mayConnect ? integrationsApi.getIntegrations() : Promise.resolve([])), {
    initial: null as Integration[] | null,
  });
  useEffect(() => {
    if (mayConnect) void linked.reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload is stable; read again once the session says who this is
  }, [mayConnect]);

  const read = () =>
    api
      .workConnectors(locale)
      .then((r) => setItems(r.items))
      .catch(() => setItems([]));
  useEffect(() => {
    void read();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again only when the language changes
  }, [locale]);

  const attempt = async (step: () => Promise<unknown>) => {
    setFailure("");
    try {
      await step();
      await read();
    } catch (error) {
      setFailure(error instanceof Error && error.message ? error.message : t("work.common.failed"));
    }
  };
  const connect = (c: WorkConnector) =>
    attempt(async () => {
      const answer = await api.connectWorkConnector(c.id, `${window.location.origin}${CALLBACK}`);
      // Signing in happens at the service; the callback page brings the person back.
      if (answer.authorization_url) window.location.assign(answer.authorization_url);
    });

  const all = items || [];
  const installed = all.filter((c) => c.installed);
  const card = (c: WorkConnector) => (
    <li key={c.id} className={cn(ui.card, "flex items-center gap-3 px-4 py-3.5")}>
      <span aria-hidden className={cn(ui.icon, "size-10 text-base")}>
        {c.name.charAt(0)}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-sm font-semibold text-foreground">{c.name}</b>
        <span className="truncate text-xs text-muted">
          {tab === "installed" && c.installed && !c.connected ? t("work.connectors.not_signed_in") : c.description || c.url}
        </span>
      </span>
      {tab === "installed" ? (
        <>
          {c.installed && !c.connected && c.auth === "oauth" && (
            <button type="button" className={ui.small} onClick={() => void connect(c)}>
              {t("work.connectors.sign_in")}
            </button>
          )}
          <Switch on={c.enabled} label={c.name} onChange={(on) => void attempt(() => api.updateWorkConnector(c.id, on))} />
          <button
            type="button"
            className={ui.ghost}
            aria-label={`${t("work.skills.remove")}: ${c.name}`}
            onClick={() => void attempt(() => api.removeWorkConnector(c.id))}
          >
            <Trash2 aria-hidden />
          </button>
        </>
      ) : c.auth === "desktop" ? (
        <span className="shrink-0 text-xs text-subtle">{t("work.connectors.desktop")}</span>
      ) : c.installed && c.connected ? (
        <Check aria-label={t("work.skills.installed")} className="size-4 shrink-0 text-success" />
      ) : (
        <button
          type="button"
          className={ui.ghost}
          aria-label={`${t("work.connectors.connect")}: ${c.name}`}
          onClick={() => void connect(c)}
        >
          <Plus aria-hidden />
        </button>
      )}
    </li>
  );
  const grid = "m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3 p-0";

  return (
    <WorkScreen
      title={t("work.connectors.title")}
      lede={t("work.connectors.lede")}
      action={
        <button type="button" className={ui.primary} onClick={() => setAdding((open) => !open)} aria-expanded={adding}>
          <Plus aria-hidden />
          {t("work.connectors.add_own")}
        </button>
      }
    >
      <section className="flex items-center gap-6 overflow-hidden rounded-[14px] bg-accent-soft px-6 py-7">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 text-lg font-semibold text-foreground">{t("work.connectors.banner_title")}</h2>
          <p className="m-0 mt-1.5 text-[13px] text-muted">{t("work.connectors.banner_text")}</p>
        </div>
        <Plug aria-hidden className="size-14 shrink-0 text-accent max-sm:hidden" />
      </section>

      {mayConnect ? <Connections providers={["tokenhub"]} list={linked.data} onChanged={() => void linked.reload()} /> : null}

      {adding && (
        <form
          className={ui.form}
          onSubmit={(event) => {
            event.preventDefault();
            void attempt(async () => {
              await api.addWorkConnector({ name: draft.name, url: draft.url, token: draft.token || undefined });
              setAdding(false);
              setDraft({ name: "", url: "", token: "" });
              setTab("installed");
            });
          }}
        >
          <Field>
            <FieldLabel htmlFor={`${id}-name`}>{t("work.skills.name")}</FieldLabel>
            <Input
              id={`${id}-name`}
              required
              maxLength={100}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-url`}>{t("work.connectors.url")}</FieldLabel>
            <Input
              id={`${id}-url`}
              required
              type="url"
              pattern="https://.*"
              placeholder="https://example.com/mcp"
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor={`${id}-token`}>{t("work.connectors.token")}</FieldLabel>
            <Input
              id={`${id}-token`}
              type="password"
              autoComplete="off"
              value={draft.token}
              onChange={(e) => setDraft({ ...draft, token: e.target.value })}
              placeholder={t("work.connectors.token_hint")}
            />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={ui.primary}>
              {t("work.common.save")}
            </button>
            <button type="button" className={ui.ghost} onClick={() => setAdding(false)}>
              {t("work.common.cancel")}
            </button>
          </div>
        </form>
      )}
      <Failure text={failure} />

      <div role="tablist" aria-label={t("work.connectors.title")} className="flex flex-wrap items-baseline gap-6">
        {(
          [
            ["market", t("work.skills.market")],
            ["installed", `${t("work.skills.installed")} ${installed.length}`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "border-0 bg-transparent p-0 text-xl font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
              tab === value ? "text-foreground" : "text-subtle hover:text-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "installed" ? (
        installed.length ? (
          <ul className={grid}>{installed.map(card)}</ul>
        ) : (
          items && <p className="m-0 text-sm text-subtle">{t("work.connectors.none")}</p>
        )
      ) : (
        CATEGORIES.map((category) => {
          const group = all.filter((c) => c.kind === "catalog" && c.category === category);
          return group.length ? (
            <section key={category} className="flex flex-col gap-2.5">
              <h2 className="m-0 text-[13px] font-normal text-subtle">{t(`work.connectors.cat.${category}` as TranslationKey)}</h2>
              <ul className={grid}>{group.map(card)}</ul>
            </section>
          ) : null;
        })
      )}
    </WorkScreen>
  );
}

/** Where a service's sign-in comes back (/work/connectors/callback): hand the code over, then the list. */
export function WorkConnectorCallback() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useSearchParams();
  const [failure, setFailure] = useState("");
  useEffect(() => {
    const code = params.get("code"),
      state = params.get("state");
    if (!code || !state) {
      setFailure(params.get("error_description") || params.get("error") || t("work.common.failed"));
      return;
    }
    api
      .finishWorkConnector(state, code)
      .then(() => router.replace("/work/connectors"))
      .catch((error) => setFailure(error instanceof Error && error.message ? error.message : t("work.common.failed")));
  }, [params, router, t]);
  return (
    <WorkScreen title={t("work.connectors.title")}>
      {failure ? <Failure text={failure} /> : <p className="m-0 text-sm text-subtle">{t("work.connectors.finishing")}</p>}
    </WorkScreen>
  );
}
