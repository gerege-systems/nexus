"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import { useCallback, useEffect, useState } from "react";
import { Card, EmptyState, ErrorState, Skeleton } from "@gerege-systems/ui";
import { History } from "lucide-react";
import { useI18n } from "@/shared/i18n";
import { formatMoment } from "@/shared/datetime";
import { miniappApi, type AuditEntry, type DevApp } from "@/features/miniapp/api/miniapp";
import { appear } from "@/shared/motion";
import { describeMiniappError } from "../form";

/** The actions the module records (change.action in http.go), each with its words. */
const KNOWN = new Set([
  "registered",
  "updated",
  "manifest_checked",
  "credentials_rotated",
  "webhook_set",
  "webhook_removed",
  "submitted",
  "approved",
  "rejected",
  "suspended",
]);

/**
 * What happened to the app, newest first: the module's own audit table, the
 * last hundred entries. It is read again whenever the app's version moves, so
 * a save made on another tab is here when the developer comes to look.
 */
export function AuditTab({ app }: { app: DevApp }) {
  const { t } = useI18n();
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      const answer = await miniappApi.audit(app.id);
      setEntries(answer.entries || []);
      setError(null);
    } catch (err) {
      setError(err);
    }
    // app.version: a change elsewhere on the screen is a new entry here.
  }, [app.id, app.version]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    void load();
  }, [load]);

  if (error && !entries) return <ErrorState variant="generic" description={describeMiniappError(error, t)} onRetry={() => void load()} />;

  return (
    <Card padding="none">
      <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm font-semibold text-foreground">
        <History className="size-4 text-muted" aria-hidden />
        {t("miniapp.audit.title")}
      </h2>
      {!entries ? (
        <div className="space-y-3 p-4" role="status" aria-label={t("base.message.loading")}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <EmptyState className="py-12" icon={<History />} title={t("miniapp.audit.empty")} />
      ) : (
        <ol className="divide-y divide-line">
          {entries.map((entry, i) => {
            const anim = appear(i);
            return (
              <li key={entry.id} className={`flex items-start gap-3 px-4 py-3 ${anim.className}`} style={anim.style}>
                <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {KNOWN.has(entry.action) ? t(`miniapp.audit.${entry.action}`) : entry.action}
                  </p>
                  <Detail entry={entry} />
                </div>
                <time className="shrink-0 whitespace-nowrap text-xs text-muted" dateTime={entry.created_at}>
                  {formatMoment(entry.created_at)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

/** The one line of detail worth reading, by action: which fields, which environment, what the operator said. */
function Detail({ entry }: { entry: AuditEntry }) {
  const { t } = useI18n();
  const detail = entry.detail || {};
  const parts: string[] = [];
  if (Array.isArray(detail.fields) && detail.fields.length > 0) {
    parts.push(
      (detail.fields as string[])
        .map((field) => {
          const key = `miniapp.field.${field}`;
          const label = t(key);
          return label === key ? field : label;
        })
        .join(", "),
    );
  }
  if (typeof detail.environment === "string") parts.push(`${detail.environment} · ${String(detail.client_id ?? "")}`);
  if (typeof detail.manifest_version === "string") parts.push(t("miniapp.audit.manifest_version", { version: detail.manifest_version }));
  if (typeof detail.webhook_url === "string") parts.push(detail.webhook_url);
  if (typeof detail.slug === "string") parts.push(detail.slug);
  const note = typeof detail.note === "string" && detail.note ? detail.note : null;
  if (parts.length === 0 && !note) return null;
  return (
    <div className="mt-0.5 space-y-1">
      {parts.length > 0 ? <p className="break-words font-mono text-xs text-muted">{parts.join(" · ")}</p> : null}
      {note ? <p className="rounded-lg bg-surface-2 px-3 py-2 text-xs text-foreground">{note}</p> : null}
    </div>
  );
}
