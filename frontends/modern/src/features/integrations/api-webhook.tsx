"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { BoardSide, Named, useBoardSide } from "@/shared/board-side";
import { useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Code2, Plus } from "lucide-react";
import { api, type Integration, type OAuth2Client } from "@/shell/api";
import { describeError } from "@/shared/api/error";
import { relativeDate } from "@/shared/datetime";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";

/**
 * «API ба Webhook», in an organisation's settings and in a person's own: on the core's own machinery.
 * An API key is a confidential client for the client_credentials grant (/sso-clients/apps), the
 * webhook is the workspace's "webhook" integration. Both APIs let a home's owner through.
 */
export function ApiWebhookPage() {
  const { t, locale } = useI18n();
  const [naming, setNaming] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ id: string; secret: string } | null>(null);
  const [hook, setHook] = useState("");
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const { data, reload } = useResource<{ keys: OAuth2Client[] | null; webhook: Integration | null }>(
    async () => {
      const [clients, links] = await Promise.all([api.getSSOClients().catch(() => null), api.getIntegrations().catch(() => [])]);
      const webhook = (links ?? []).find((i) => i.provider === "webhook") ?? null;
      setHook(webhook?.target_url ?? "");
      const keys = clients && clients.filter((c) => c.client_type === "confidential" && c.grant_types.includes("client_credentials"));
      return { keys, webhook };
    },
    { initial: { keys: [], webhook: null } },
  );

  async function run(work: () => Promise<unknown>, done?: string) {
    setBusy(true);
    setBanner(null);
    try {
      await work();
      if (done) setBanner({ ok: true, text: done });
      await reload();
    } catch (err) {
      setBanner({ ok: false, text: describeError(err, t, t("apiwebhook.failed")) });
    } finally {
      setBusy(false);
    }
  }

  const create = () =>
    run(async () => {
      const made = await api.createSSOClient({
        client_name: naming!.trim(),
        client_type: "confidential",
        redirect_uris: [],
        grant_types: ["client_credentials"],
        scopes: [],
      });
      setNaming(null);
      if (made.client_secret) setSecret({ id: made.client_id, secret: made.client_secret });
    });

  // An emptied URL lets the webhook go.
  const saveHook = () =>
    run(() => {
      const url = hook.trim();
      const had = data.webhook;
      if (!url) return had ? api.deleteIntegration(had.id) : Promise.resolve();
      return had
        ? api.updateIntegration(had.id, { provider: "webhook", name: had.name, target_url: url })
        : api.registerIntegration({ provider: "webhook", name: "Webhook", target_url: url });
    }, t("apiwebhook.webhook.saved"));

  // On a computer making a key and its secret shown once are the right panel's (shared/board-side); the list stays.
  const slot = useBoardSide();
  const name = naming ?? "";
  const namer = (
    <form
      className={slot ? "flex flex-col gap-2" : "flex items-center gap-2"}
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) void create();
      }}
    >
      <Input
        autoFocus={!slot}
        value={name}
        placeholder={t("apiwebhook.keys.name")}
        aria-label={t("apiwebhook.keys.name")}
        disabled={data.keys === null}
        onChange={(e) => setNaming(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setNaming(null)}
      />
      <Button type="submit" disabled={busy || !name.trim()}>
        {slot ? <Plus aria-hidden className="size-4" /> : null}
        {t(slot ? "apiwebhook.keys.create" : "apiwebhook.keys.make")}
      </Button>
    </form>
  );
  const secretBlock = secret ? (
    <div
      className={
        slot
          ? "flex flex-col gap-2 rounded-2xl border border-line bg-background-subtle px-4 py-3 text-sm"
          : "flex flex-col gap-2 border-t border-line bg-background-subtle px-5 py-4 text-sm"
      }
    >
      <b className="text-foreground">{t("apiwebhook.keys.secret_once")}</b>
      <code className="font-mono text-xs break-all">{secret.id}</code>
      <code className="font-mono text-xs break-all">{secret.secret}</code>
      <span className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => void navigator.clipboard?.writeText(secret.secret)}>
          {t("apiwebhook.copy")}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setSecret(null)}>
          {t("apiwebhook.close")}
        </Button>
      </span>
    </div>
  ) : null;
  const card = "overflow-hidden rounded-3xl border border-line bg-surface";
  const row = "flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line px-5 py-3.5 text-sm";
  return (
    <div className="flex flex-col gap-5">
      {slot ? (
        <BoardSide title={t("apiwebhook.keys.create")} sub={t("apiwebhook.keys.create_sub")}>
          {namer}
          {secretBlock}
        </BoardSide>
      ) : null}
      <header className="flex flex-col gap-2">
        <h1 className="flex items-center gap-3 text-[28px] leading-[1.1] text-foreground">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent [&>svg]:size-5">
            <Code2 />
          </span>
          <Named>{t("apiwebhook.title")}</Named>
        </h1>
        <p className="text-sm text-subtle">{t("apiwebhook.subtitle")}</p>
      </header>

      {banner && (
        <Alert variant={banner.ok ? "success" : "danger"} live>
          {banner.text}
        </Alert>
      )}

      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <h2 className="text-base font-bold text-foreground">{t("apiwebhook.keys.title")}</h2>
          {slot ? null : naming === null ? (
            <Button onClick={() => setNaming("")} disabled={data.keys === null}>
              <Plus aria-hidden className="size-4" /> {t("apiwebhook.keys.create")}
            </Button>
          ) : (
            namer
          )}
        </div>
        {!slot && secretBlock}
        {data.keys === null ? (
          <p className={`${row} text-subtle`}>{t("apiwebhook.keys.unavailable")}</p>
        ) : data.keys.length === 0 ? (
          <p className={`${row} text-subtle`}>{t("apiwebhook.keys.none")}</p>
        ) : (
          data.keys.map((c) => (
            <div className={row} key={c.client_id}>
              <b className="text-foreground">{c.client_name}</b>
              <code className="font-mono text-xs">{c.client_id}</code>
              <span className="text-subtle">{t("apiwebhook.keys.created", { date: relativeDate(c.created_at, "—", locale) })}</span>
              <span className="text-subtle">{relativeDate(c.last_used_at, t("apiwebhook.keys.unused"), locale)}</span>
              <button
                type="button"
                className="ms-auto font-bold text-danger-text disabled:opacity-60"
                disabled={busy}
                onClick={() => void run(() => api.deleteSSOClient(c.client_id))}
              >
                {t("apiwebhook.keys.revoke")}
              </button>
            </div>
          ))
        )}
      </section>

      <section className={`${card} flex flex-col gap-3 px-5 py-4`}>
        <h2 className="text-base font-bold text-foreground">Webhook</h2>
        <p className="text-sm text-subtle">{t("apiwebhook.webhook.hint")}</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void saveHook();
          }}
        >
          <Input
            type="url"
            value={hook}
            placeholder="https://example.mn/webhook"
            aria-label="Webhook URL"
            onChange={(e) => setHook(e.target.value)}
          />
          <Button type="submit" variant="outline" disabled={busy || hook.trim() === (data.webhook?.target_url ?? "")}>
            {t("apiwebhook.save")}
          </Button>
        </form>
      </section>
    </div>
  );
}
