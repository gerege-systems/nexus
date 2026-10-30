"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Badge, Button, Card } from "@gerege-systems/ui";
import { FlaskConical, KeyRound, Radio, RotateCcw } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { miniappApi, type DevApp, type Environment, type IssuedCredentials } from "@/features/miniapp/api/miniapp";
import { CopyField, IconChip, appearing } from "../parts";
import { ConfirmSheet, SecretSheet } from "../sheets";

/**
 * The two credentials an app's backend runs on — test for its developer's own
 * launches, live for everybody once approved — and issuing their secrets.
 *
 * The client ids never change; a secret is issued here and shown once, in a
 * sheet stacked over a confirmation, because only its hash is kept. Issuing
 * one replaces the old at once — which is the point when a secret leaks, so it
 * is allowed in any state but suspension, review included.
 */
export function CredentialsTab({ app, manage, reload }: { app: DevApp; manage: boolean; reload: () => Promise<DevApp | null> }) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState<Environment | null>(null);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const suspended = app.review_status === "suspended";

  async function issue() {
    if (!confirm) return;
    const answer = await miniappApi.issueCredentials(app.id, confirm);
    setIssued(answer);
    // The app's version moved; the settings form must edit the new one.
    void reload();
  }

  const has = (env: Environment) => (env === "live" ? app.has_live_secret : app.has_test_secret);

  return (
    <div className="space-y-4">
      {suspended ? <Alert variant="warning">{t("miniapp.refusal.suspended")}</Alert> : null}
      <div className="grid gap-4 lg:grid-cols-2">
        {(["test", "live"] as const).map((env, i) => (
          <Card key={env} padding="lg" {...appearing(i, "flex flex-col gap-5")}>
            <div className="flex items-start gap-3">
              <IconChip tone={env === "live" ? "accent" : "muted"}>{env === "live" ? <Radio /> : <FlaskConical />}</IconChip>
              <div className="min-w-0 flex-1">
                <h2 className="text-sm font-semibold text-foreground">{t(`miniapp.credentials.${env}_title`)}</h2>
                <p className="text-xs text-muted">{t(`miniapp.credentials.${env}_subtitle`)}</p>
              </div>
              <Badge variant="subtle" tone={has(env) ? "success" : "neutral"} dot>
                {has(env) ? t("miniapp.credentials.secret_set") : t("miniapp.credentials.secret_none")}
              </Badge>
            </div>
            <CopyField
              label="client_id"
              value={env === "live" ? app.live_client_id : app.test_client_id}
              copyLabel={t("miniapp.credentials.copy_client_id")}
            />
            <p className="text-xs text-muted">
              {has(env) ? t("miniapp.credentials.secret_hashed") : t("miniapp.credentials.secret_missing")}
            </p>
            {manage ? (
              <Button
                className="mt-auto self-start"
                variant={has(env) ? "outline" : "primary"}
                leadingIcon={has(env) ? <RotateCcw aria-hidden /> : <KeyRound aria-hidden />}
                disabled={suspended}
                onClick={() => setConfirm(env)}
              >
                {has(env) ? t("miniapp.credentials.rotate") : t("miniapp.credentials.issue")}
              </Button>
            ) : null}
          </Card>
        ))}
      </div>

      <Card padding="lg" {...appearing(2, "space-y-3")}>
        <h2 className="text-sm font-semibold text-foreground">{t("miniapp.credentials.usage_title")}</h2>
        <p className="text-xs text-muted">{t("miniapp.credentials.usage_body")}</p>
        <pre className="overflow-x-auto rounded-lg border border-line bg-surface-2 p-3 font-mono text-xs leading-5 text-foreground">
          {`POST /api/v1/miniapp/oauth/token
Authorization: Basic base64(${app.live_client_id}:<client_secret>)
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code&code=<?launch=…>

GET /api/v1/miniapp/me
Authorization: Bearer <access_token>`}
        </pre>
      </Card>

      <ConfirmSheet
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={
          confirm && has(confirm)
            ? t("miniapp.credentials.rotate_title", { env: confirm })
            : t("miniapp.credentials.issue_title", { env: confirm ?? "" })
        }
        description={confirm && has(confirm) ? t("miniapp.credentials.rotate_body") : t("miniapp.credentials.issue_body")}
        confirmLabel={confirm && has(confirm) ? t("miniapp.credentials.rotate") : t("miniapp.credentials.issue")}
        destructive={!!confirm && has(confirm)}
        onConfirm={issue}
      />
      <SecretSheet
        secret={issued?.client_secret ?? null}
        clientId={issued?.client_id}
        title={t("miniapp.secret.client_title", { env: issued?.environment ?? "" })}
        onClose={() => setIssued(null)}
      />
    </div>
  );
}
