"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useState } from "react";
import { Alert, Button, Card, Switch, cn, toast } from "@gerege-systems/ui";
import { CheckCircle2, ChevronRight, Circle, ClipboardCheck, Power, Send } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import { miniappApi, type DevApp, type Issue } from "@/features/miniapp/api/miniapp";
import { IconChip, IssueList, ReviewBadge, appearing } from "../parts";
import { ConfirmSheet } from "../sheets";
import { checklist, codeOf, describeMiniappError, isSensitiveEditable, issuesOf } from "../form";
import type { EditorTab } from "./app-editor";

/**
 * Sending the app to the operator, and what the operator answered.
 *
 * The checklist is the module's submitIssues read off the app as it stands —
 * a manifest that passed, the three pages a person reads before trusting an
 * app, a webhook when it takes payments, a live secret to run on — each with
 * the tab that fixes it. Submitting still asks the server, which runs every
 * registry rule again and names every missing piece at once (400 not_ready);
 * those come back under the button rather than one per attempt.
 *
 * Once approved, the one switch a developer holds is maintenance: an approved
 * app may take itself offline for a while and back. Going live and going away
 * are the operator's.
 */
export function ReviewCard({
  app,
  manage,
  onChange,
  onGoTo,
}: {
  app: DevApp;
  manage: boolean;
  onChange: (app: DevApp) => void;
  onGoTo: (tab: EditorTab) => void;
}) {
  const { t } = useI18n();
  const [confirm, setConfirm] = useState(false);
  const [issues, setIssues] = useState<Issue[]>([]);
  const [switching, setSwitching] = useState(false);
  const [failure, setFailure] = useState("");
  const items = checklist(app);
  const ready = items.every((item) => item.ok);
  const submittable = isSensitiveEditable(app);

  async function submit() {
    setIssues([]);
    try {
      const updated = await miniappApi.submit(app.id);
      onChange(updated);
      toast({ variant: "success", title: t("miniapp.review_card.submitted") });
    } catch (err) {
      if (codeOf(err) === "not_ready") {
        setIssues(issuesOf(err));
        setConfirm(false);
        return;
      }
      throw err;
    }
  }

  async function toggleMaintenance(on: boolean) {
    setSwitching(true);
    setFailure("");
    try {
      const updated = await miniappApi.update(app.id, app.version, { status: on ? "maintenance" : "active" });
      onChange(updated);
      toast({ variant: "success", title: on ? t("miniapp.review_card.maintenance_on") : t("miniapp.review_card.maintenance_off") });
    } catch (err) {
      setFailure(describeMiniappError(err, t));
    } finally {
      setSwitching(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card padding="lg" {...appearing(0, "space-y-5")}>
        <div className="flex items-start gap-3">
          <IconChip tone="accent">
            <ClipboardCheck />
          </IconChip>
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-foreground">{t("miniapp.review_card.title")}</h2>
            <p className="text-xs text-muted">{t("miniapp.review_card.subtitle")}</p>
          </div>
          <ReviewBadge status={app.review_status} />
        </div>

        {app.review_status === "in_review" ? (
          <Alert variant="info">
            {t("miniapp.review_card.in_review", { date: app.submitted_at ? formatMoment(app.submitted_at) : "—" })}
          </Alert>
        ) : null}
        {app.review_status === "approved" ? (
          <Alert variant="success">
            {t("miniapp.review_card.approved", { date: app.reviewed_at ? formatMoment(app.reviewed_at) : "—" })}
          </Alert>
        ) : null}
        {app.review_note && app.review_status === "approved" ? (
          <p className="rounded-lg bg-surface-2 px-3 py-2 text-sm text-foreground">
            <span className="font-medium">{t("miniapp.review_card.operator_note")}</span> {app.review_note}
          </p>
        ) : null}

        <ul className="divide-y divide-line rounded-lg border border-line">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-3 px-3 py-2.5">
              {item.ok ? (
                <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 shrink-0 text-muted" aria-hidden />
              )}
              <span className={cn("min-w-0 flex-1 text-sm", item.ok ? "text-foreground" : "text-muted")}>
                <span className="sr-only">{item.ok ? t("miniapp.review_card.done") : t("miniapp.review_card.todo")}: </span>
                {t(`miniapp.check.${item.key}`)}
              </span>
              {!item.ok && submittable ? (
                <Button size="sm" variant="ghost" trailingIcon={<ChevronRight aria-hidden />} onClick={() => onGoTo(item.tab)}>
                  {t(`miniapp.tab.${item.tab}`)}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>

        <IssueList issues={issues} />

        {manage && submittable ? (
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" leadingIcon={<Send aria-hidden />} onClick={() => setConfirm(true)}>
              {app.review_status === "rejected" ? t("miniapp.review_card.resubmit") : t("miniapp.review_card.submit")}
            </Button>
            {!ready ? <p className="text-xs text-muted">{t("miniapp.review_card.not_ready_hint")}</p> : null}
          </div>
        ) : null}
      </Card>

      {app.review_status === "approved" ? (
        <Card padding="lg" {...appearing(1, "space-y-4")}>
          <div className="flex items-start gap-3">
            <IconChip>
              <Power />
            </IconChip>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-foreground">{t("miniapp.review_card.operations_title")}</h2>
              <p className="text-xs text-muted">{t("miniapp.review_card.operations_subtitle")}</p>
            </div>
          </div>
          <Switch
            label={t("miniapp.review_card.maintenance")}
            description={t("miniapp.review_card.maintenance_hint")}
            checked={app.status === "maintenance"}
            disabled={!manage || switching}
            onCheckedChange={(on) => void toggleMaintenance(on)}
          />
          {failure ? (
            <Alert variant="danger" live>
              {failure}
            </Alert>
          ) : null}
        </Card>
      ) : null}

      <ConfirmSheet
        open={confirm}
        onOpenChange={setConfirm}
        title={t("miniapp.review_card.confirm_title")}
        description={t("miniapp.review_card.confirm_body")}
        confirmLabel={t("miniapp.review_card.submit")}
        onConfirm={submit}
      >
        <ul className="space-y-1.5 text-sm">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-2">
              {item.ok ? (
                <CheckCircle2 className="size-4 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 text-muted" aria-hidden />
              )}
              <span className={item.ok ? "text-foreground" : "text-muted"}>{t(`miniapp.check.${item.key}`)}</span>
            </li>
          ))}
        </ul>
      </ConfirmSheet>
    </div>
  );
}
