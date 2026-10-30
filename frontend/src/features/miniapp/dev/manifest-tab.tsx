"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Textarea, cn } from "@gerege-systems/ui";
import { CheckCircle2, FileCode2, FileJson, ShieldCheck, XCircle } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import { miniappApi, type DevApp, type Issue, type ManifestCheck } from "@/features/miniapp/api/miniapp";
import { appear } from "@/shared/motion";
import { CopyButton, CopyField, IconChip, IssueList, appearing } from "../parts";
import { describeMiniappError, isEditable, manifestLocation, manifestTemplate } from "../form";

/**
 * The manifest: the file on the app's own origin that proves whoever
 * registered it controls that origin.
 *
 * "Check" asks the module to fetch it from where it lives, validate it against
 * the standard and cross-check it with the registry — slug, client id,
 * verification token, entry and origins. A pass is recorded (it is what review
 * requires first) and narrows the app's bridge methods and external links to
 * what the manifest declares, which is why the app comes back changed.
 *
 * The template is this app's registry entry written out as a manifest that
 * would pass, for a developer starting from nothing; the validator below it
 * checks a draft against the schema before it is deployed anywhere.
 */
export function ManifestTab({ app, manage, reload }: { app: DevApp; manage: boolean; reload: () => Promise<DevApp | null> }) {
  const { t } = useI18n();
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<ManifestCheck | null>(null);
  const [failure, setFailure] = useState("");
  const template = useMemo(() => JSON.stringify(manifestTemplate(app), null, 2), [app]);
  const fetched = result?.manifest && typeof result.manifest === "object" ? JSON.stringify(result.manifest, null, 2) : null;

  async function check() {
    setChecking(true);
    setFailure("");
    try {
      const answer = await miniappApi.checkManifest(app.id);
      setResult(answer);
      if (answer.ok) await reload();
    } catch (err) {
      setResult(null);
      setFailure(describeMiniappError(err, t));
    } finally {
      setChecking(false);
    }
  }

  const canCheck = manage && isEditable(app);

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-5")}>
        <div className="flex flex-wrap items-start gap-3">
          <IconChip tone="accent">
            <ShieldCheck />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.manifest.check_title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.manifest.check_subtitle")}</p>
          </div>
          {app.manifest_checked_at ? (
            <Badge variant="subtle" tone="success" icon={<CheckCircle2 className="size-3" aria-hidden />}>
              {t("miniapp.manifest.checked", { version: app.manifest_version || "—", date: formatMoment(app.manifest_checked_at) })}
            </Badge>
          ) : (
            <Badge variant="subtle" tone="warning">
              {t("miniapp.manifest.not_checked")}
            </Badge>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <CopyField
            label={t("miniapp.manifest.location")}
            value={manifestLocation(app)}
            copyLabel={t("miniapp.manifest.copy_location")}
            hint={app.manifest_url ? undefined : t("miniapp.manifest.location_default")}
          />
          <CopyField
            label={t("miniapp.manifest.verification")}
            value={app.verification_token}
            copyLabel={t("miniapp.manifest.copy_verification")}
            hint={t("miniapp.manifest.verification_hint")}
          />
        </div>
        <p className="text-xs text-muted">{t("miniapp.manifest.must_match", { slug: app.slug, client_id: app.live_client_id })}</p>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            leadingIcon={<ShieldCheck aria-hidden />}
            loading={checking}
            disabled={!canCheck}
            onClick={() => void check()}
          >
            {t("miniapp.manifest.check")}
          </Button>
          {!canCheck && manage ? <p className="text-xs text-muted">{t("miniapp.manifest.locked")}</p> : null}
        </div>

        {failure ? (
          <Alert variant="danger" live>
            {failure}
          </Alert>
        ) : null}
        {result ? <CheckResult result={result} /> : null}
      </Card>

      {fetched ? (
        <Card padding="none" {...appear(1)}>
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <FileJson className="size-4 text-muted" aria-hidden />
              {t("miniapp.manifest.fetched")}
            </h2>
            {result?.fetched_from ? <code className="truncate font-mono text-xs text-muted">{result.fetched_from}</code> : null}
          </div>
          <pre className="max-h-96 overflow-auto p-4 font-mono text-xs leading-5 text-foreground">{fetched}</pre>
        </Card>
      ) : null}

      <Card padding="none" {...appear(2)}>
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <FileCode2 className="size-4 text-muted" aria-hidden />
              {t("miniapp.manifest.template_title")}
            </h2>
            <p className="text-xs text-muted">{t("miniapp.manifest.template_subtitle")}</p>
          </div>
          <CopyButton value={template} label={t("miniapp.manifest.copy_template")} />
        </div>
        <pre className="max-h-80 overflow-auto p-4 font-mono text-xs leading-5 text-foreground">{template}</pre>
      </Card>

      {manage ? <DraftValidator index={3} /> : null}
    </div>
  );
}

function CheckResult({ result }: { result: ManifestCheck }) {
  const { t } = useI18n();
  return (
    <div className="space-y-3" role="status">
      <p className={cn("flex items-center gap-2 text-sm font-semibold", result.ok ? "text-success" : "text-danger")}>
        {result.ok ? <CheckCircle2 className="size-4" aria-hidden /> : <XCircle className="size-4" aria-hidden />}
        {result.ok ? t("miniapp.manifest.passed") : t("miniapp.manifest.failed", { count: result.errors.length })}
      </p>
      <IssueList issues={result.errors} />
    </div>
  );
}

/** A manifest pasted in, checked against the schema alone — before it is deployed anywhere. */
function DraftValidator({ index }: { index: number }) {
  const { t } = useI18n();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [issues, setIssues] = useState<Issue[] | null>(null);
  const [failure, setFailure] = useState("");

  async function validate() {
    setFailure("");
    setIssues(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      setFailure(t("miniapp.manifest.not_json"));
      return;
    }
    setBusy(true);
    try {
      const answer = await miniappApi.validateManifest(parsed);
      setIssues(answer.errors || []);
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card padding="lg" {...appearing(index, "space-y-4")}>
      <div>
        <h2 className="text-sm font-semibold text-foreground">{t("miniapp.manifest.validate_title")}</h2>
        <p className="text-xs text-muted">{t("miniapp.manifest.validate_subtitle")}</p>
      </div>
      <Textarea
        label={t("miniapp.manifest.draft")}
        hideLabel
        className="[&_textarea]:font-mono [&_textarea]:text-xs"
        minRows={6}
        maxRows={18}
        autoResize
        spellCheck={false}
        placeholder='{ "omas_version": "1.0", … }'
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setIssues(null);
        }}
      />
      <Button variant="outline" loading={busy} disabled={!text.trim()} onClick={() => void validate()}>
        {t("miniapp.manifest.validate")}
      </Button>
      {failure ? (
        <Alert variant="danger" live>
          {failure}
        </Alert>
      ) : null}
      {issues ? (
        issues.length === 0 ? (
          <Alert variant="success" live>
            {t("miniapp.manifest.draft_ok")}
          </Alert>
        ) : (
          <IssueList issues={issues} />
        )
      ) : null}
    </Card>
  );
}
