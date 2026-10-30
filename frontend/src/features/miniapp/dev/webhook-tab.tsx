"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Badge, Button, Card, Input } from "@gerege-systems/ui";
import { RotateCcw, Trash2, Webhook } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { miniappApi, type DevApp } from "@/features/miniapp/api/miniapp";
import { IconChip, appearing } from "../parts";
import { ConfirmSheet, SecretSheet } from "../sheets";
import { isEditable, originOf } from "../form";
import { WebhookDeliveries } from "./webhook-deliveries";

/**
 * Where the app's events will be delivered, and the secret they are signed
 * with.
 *
 * Setting a URL always issues a new secret and answers with it once — sealed
 * with the deployment's cipher, not hashed, because every delivery has to be
 * signed with it again. A deployment without INTEGRATION_ENCRYPTION_KEY cannot
 * store one and says so (503 no_secret_key) instead of keeping it in the
 * clear. The URL and the secret are what an app with the `payments` scope
 * needs before review.
 *
 * Below them, the outbox itself (WebhookDeliveries): what was sent, how it
 * went, the body, "send again" and a signed test event.
 */
export function WebhookTab({ app, manage, reload }: { app: DevApp; manage: boolean; reload: () => Promise<DevApp | null> }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(app.webhook_url || "");
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"set" | "remove" | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const editable = manage && isEditable(app);
  const trimmed = url.trim();
  const changed = trimmed !== (app.webhook_url || "");
  const payments = app.scopes.includes("payments");

  function ask(kind: "set" | "remove") {
    if (kind === "set" && !originOf(trimmed)) {
      setError(t("miniapp.error.url"));
      return;
    }
    setError("");
    setConfirm(kind);
  }

  async function apply() {
    const answer = await miniappApi.setWebhook(app.id, confirm === "remove" ? null : trimmed);
    if (answer.webhook_secret) setSecret(answer.webhook_secret);
    if (confirm === "remove") setUrl("");
    await reload();
  }

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-5")}>
        <div className="flex items-start gap-3">
          <IconChip tone="accent">
            <Webhook />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.webhook.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.webhook.subtitle")}</p>
          </div>
          <Badge variant="subtle" tone={app.has_webhook_secret ? "success" : "neutral"} dot>
            {app.webhook_url ? t("miniapp.webhook.set") : t("miniapp.webhook.none")}
          </Badge>
        </div>
        {payments && !app.webhook_url ? <Alert variant="warning">{t("miniapp.webhook.payments_required")}</Alert> : null}
        {manage && !isEditable(app) ? <Alert variant="info">{t("miniapp.webhook.locked")}</Alert> : null}
        <Input
          label={t("miniapp.field.webhook_url")}
          type="url"
          className="[&_input]:font-mono"
          placeholder="https://api.example.mn/gerege/webhook"
          value={url}
          error={error || undefined}
          helperText={t("miniapp.webhook.url_hint")}
          disabled={!editable}
          onChange={(event) => {
            setUrl(event.target.value);
            setError("");
          }}
        />
        {editable ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="primary"
              leadingIcon={app.webhook_url && !changed ? <RotateCcw aria-hidden /> : <Webhook aria-hidden />}
              disabled={!trimmed}
              onClick={() => ask("set")}
            >
              {app.webhook_url && !changed ? t("miniapp.webhook.rotate") : t("miniapp.webhook.save")}
            </Button>
            {app.webhook_url ? (
              <Button variant="ghost" leadingIcon={<Trash2 aria-hidden />} onClick={() => ask("remove")}>
                {t("miniapp.webhook.remove")}
              </Button>
            ) : null}
          </div>
        ) : null}
      </Card>

      <Card padding="lg" {...appearing(1, "space-y-2")}>
        <h2 className="text-sm font-semibold text-foreground">{t("miniapp.webhook.verify_title")}</h2>
        <p className="text-xs text-muted">{t("miniapp.webhook.verify_body")}</p>
      </Card>

      <WebhookDeliveries app={app} manage={manage} />

      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "remove" ? t("miniapp.webhook.remove_title") : t("miniapp.webhook.save_title")}
        description={
          confirm === "remove"
            ? t("miniapp.webhook.remove_body")
            : app.has_webhook_secret
              ? t("miniapp.webhook.rotate_body")
              : t("miniapp.webhook.save_body")
        }
        confirmLabel={confirm === "remove" ? t("miniapp.webhook.remove") : t("miniapp.webhook.save")}
        destructive={confirm === "remove" || app.has_webhook_secret}
        onConfirm={apply}
      >
        {confirm === "set" ? (
          <code className="block break-all rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs">{trimmed}</code>
        ) : null}
      </ConfirmSheet>
      <SecretSheet secret={secret} title={t("miniapp.secret.webhook_title")} onClose={() => setSecret(null)} />
    </div>
  );
}
