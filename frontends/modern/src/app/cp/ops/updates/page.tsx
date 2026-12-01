"use client";

/**
 * Which core this deployment runs, and whether to take the next one.
 *
 * A distribution carries the core as a snapshot, and its core-sync workflow
 * opens a pull request whenever the core moves. This screen shows that pull
 * request — what it brings, whether its CI passed — and the one button that
 * asks the workflow to merge it. The console never merges anything itself;
 * the backend refuses the button unless the pull request is still the current
 * one and green, so the disabled state here is a courtesy, not the check.
 *
 * A distribution on GitLab answers the same shape — a merge request and its
 * pipeline — and only the words differ, by `provider`.
 *
 * The apps half is the App Store's own list, read again rather than repeated
 * in the API: installed against available, with the store as the place to act.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink, GitPullRequestArrow, RefreshCw } from "lucide-react";

import { useAction } from "@/portals/admin/console/action";
import { useConsole } from "@/portals/admin/console/console";
import { cp, type CorePendingUpdate, type CoreUpdates, type ListedApp } from "@/portals/admin/console/api";
import { describeError } from "@/shared/api/error";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";

type Key = Parameters<ReturnType<typeof useI18n>["t"]>[0];

const CI_TONE = { success: "success", pending: "warning", failure: "danger" } as const;

/** Whether the button may be pressed: green CI, and a role that holds deploy. */
function canApply(pending: CorePendingUpdate | null, role: string): boolean {
  return pending !== null && pending.ci === "success" && role === "superadmin";
}

export default function Updates() {
  const { t, locale } = useI18n();
  const { operator } = useConsole();
  const action = useAction();
  const [updates, setUpdates] = useState<CoreUpdates | null>(null);
  const [failure, setFailure] = useState("");
  const [apps, setApps] = useState<ListedApp[] | null>(null);
  const [appsFailure, setAppsFailure] = useState("");
  const [runUrl, setRunUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    // Two reads, each failing on its own: GitHub being down is no reason to
    // hide the app versions, nor the other way round.
    await Promise.all([
      cp.coreUpdates().then(
        (answer) => {
          setUpdates(answer);
          setFailure("");
        },
        (error) => setFailure(describeError(error, t)),
      ),
      cp.consoleApps().then(
        (answer) => {
          setApps(answer.apps.filter((app) => app.installed));
          setAppsFailure("");
        },
        (error) => setAppsFailure(describeError(error, t)),
      ),
    ]);
    setBusy(false);
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const gitlab = updates?.provider === "gitlab";
  const appLabel = (app: ListedApp) => (app.source === "catalog" ? app.name : t(app.name as Key));

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-foreground flex items-center gap-2">
            <GitPullRequestArrow className="w-6 h-6 text-accent" />
            {t("cp.section.updates")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("cp.hint.updates")}</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={busy}
          className="inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm text-foreground hover:bg-surface-hover disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} />
          {t("cp.action.refresh")}
        </button>
      </div>

      {failure && (
        <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
          {failure}
        </p>
      )}

      {runUrl && (
        <Alert variant="success" live dismissible onDismiss={() => setRunUrl("")}>
          {t("cp.updates.started")}{" "}
          <a href={runUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
            {t(gitlab ? "cp.updates.view_pipeline" : "cp.updates.view_run")}
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </Alert>
      )}

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.updates.core")}</h2>
          {updates?.configured && !updates.github_error && (
            <span className="text-xs text-muted">{t("cp.updates.checked_at", { time: formatMoment(updates.checked_at) })}</span>
          )}
        </CardHeader>
        <div className="space-y-4 p-4">
          {!updates && !failure && (
            <div role="status" aria-busy="true" className="space-y-3">
              <span className="sr-only">{t("base.message.loading")}</span>
              <Skeleton className="h-4" />
              <Skeleton className="h-4" />
            </div>
          )}
          {updates && (
            <>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t("cp.updates.running")}</p>
                <p className="mt-1 text-sm text-foreground">
                  {/* The version, then the commit: the core snapshot a distribution
                      carries, or — in the core itself, which has none — this
                      image's own commit. */}
                  <span className="font-semibold">v{updates.running.platform}</span>
                  {(updates.running.core_sha || updates.running.release) && (
                    <span className="font-mono text-muted"> · {(updates.running.core_sha || updates.running.release).slice(0, 8)}</span>
                  )}
                  {updates.running.core_date && <span className="text-muted"> · {formatMoment(updates.running.core_date)}</span>}
                </p>
              </div>

              {/* What the App Store says exists above this binary, whether or not
                  a core-sync pull request has been opened for it yet. */}
              {updates.newer && updates.newer.length > 0 ? (
                <div className="rounded-lg border border-accent-border bg-accent-soft/40 px-4 py-3">
                  <p className="text-sm font-semibold text-foreground">
                    {t("cp.updates.newer_title")} — v{updates.newer[0].version}
                  </p>
                  <p className="mt-1 text-xs text-muted">{t("cp.updates.newer_hint")}</p>
                  <ul className="mt-3 space-y-2">
                    {updates.newer.slice(0, 10).map((release) => (
                      <li key={release.version} className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
                        <span className="font-mono font-semibold text-foreground">v{release.version}</span>
                        <span className="text-xs text-muted">{formatMoment(release.released_at)}</span>
                        <Badge variant="subtle" tone={release.kind === "security" || release.kind === "breaking" ? "danger" : "neutral"}>
                          {t(`cp.updates.kind.${release.kind}` as Key)}
                        </Badge>
                        <span className="min-w-0 basis-full text-muted sm:basis-auto">
                          {release.summary[locale] || release.summary.en || release.summary.mn}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : updates.registry_checked_at ? (
                <p className="text-sm text-foreground">
                  {t("cp.updates.registry_current")}{" "}
                  <span className="text-xs text-muted">
                    {t("cp.updates.registry_checked", { time: formatMoment(updates.registry_checked_at) })}
                  </span>
                </p>
              ) : null}

              {!updates.configured && (
                <div className="text-sm rounded-lg bg-warning-soft border border-warning-border text-warning px-4 py-3">
                  <p>{t("cp.updates.not_configured")}</p>
                  <p className="mt-1">{t("cp.updates.missing_env", { names: (updates.missing ?? []).join(", ") })}</p>
                </div>
              )}

              {updates.configured && updates.github_error && (
                <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
                  {t(`cp.updates.${gitlab ? "gitlab" : "github"}.${updates.github_error}` as Key)}
                </p>
              )}

              {/* Nothing opens the pull request on a timer: the operator asks for
                  it here, then merges it below once its CI has passed. */}
              {updates.configured && !updates.github_error && !updates.pending && (updates.newer?.length ?? 0) > 0 && !gitlab && (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="min-w-0 flex-1 text-sm text-muted">{t("cp.updates.prepare_hint")}</p>
                  <Button
                    variant="primary"
                    disabled={operator.role !== "superadmin"}
                    onClick={() =>
                      action.run({
                        title: t("cp.updates.prepare"),
                        detail: t("cp.updates.prepare_detail", { version: updates.newer![0].version }),
                        perform: async () => {
                          const { url } = await cp.prepareCoreUpdate();
                          setRunUrl(url);
                        },
                        onDone: load,
                      })
                    }
                  >
                    {t("cp.updates.prepare")}
                  </Button>
                </div>
              )}

              {updates.configured && !updates.github_error && !updates.pending && !updates.newer?.length && (
                <p className="text-sm text-foreground">{t("cp.updates.current")}</p>
              )}

              {updates.configured && !updates.github_error && updates.pending && (
                <Pending
                  pending={updates.pending}
                  gitlab={gitlab}
                  allowed={canApply(updates.pending, operator.role)}
                  superadmin={operator.role === "superadmin"}
                  onApply={(pending) =>
                    action.run({
                      title: t("cp.updates.apply"),
                      detail: t(gitlab ? "cp.updates.apply_detail_gitlab" : "cp.updates.apply_detail"),
                      danger: true,
                      perform: async () => {
                        const { url } = await cp.applyCoreUpdate(pending.number);
                        setRunUrl(url);
                      },
                      onDone: load,
                    })
                  }
                />
              )}
            </>
          )}
        </div>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <CardHeader className="flex-row items-center gap-3 border-b border-border px-4 py-3">
          <h2 className="flex-1 text-base leading-tight font-semibold text-foreground">{t("cp.updates.apps")}</h2>
          <Link href="/cp/apps" className="text-sm text-accent hover:underline">
            {t("cp.updates.open_store")}
          </Link>
        </CardHeader>
        {appsFailure && (
          <p role="alert" className="m-4 text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
            {appsFailure}
          </p>
        )}
        <Table containerClassName="rounded-none border-0">
          <TableHeader>
            <TableRow>
              <TableHead>{t("cp.field.app")}</TableHead>
              <TableHead>{t("cp.field.installed")}</TableHead>
              <TableHead>{t("cp.updates.available")}</TableHead>
              <TableHead>{t("cp.field.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {apps?.map((app) => {
              const outdated = !!app.installed_version && app.installed_version !== app.version;
              return (
                <TableRow key={app.id}>
                  <TableCell>{appLabel(app)}</TableCell>
                  <TableCell>
                    <span className="font-mono text-xs">{app.installed_version || "—"}</span>
                  </TableCell>
                  <TableCell>
                    <span className="font-mono text-xs">{app.version || "—"}</span>
                  </TableCell>
                  <TableCell>
                    <Badge tone={outdated ? "warning" : "success"}>
                      {t(outdated ? "cp.updates.app_outdated" : "cp.updates.app_current")}
                    </Badge>
                  </TableCell>
                </TableRow>
              );
            })}
            {apps === null && !appsFailure && (
              <TableRow>
                <TableCell colSpan={4}>
                  <div role="status" aria-busy="true" className="space-y-3 py-2">
                    <span className="sr-only">{t("base.message.loading")}</span>
                    <Skeleton className="h-4" />
                    <Skeleton className="h-4" />
                  </div>
                </TableCell>
              </TableRow>
            )}
            {apps?.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                  {t("cp.updates.no_apps")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {action.dialog}
    </div>
  );
}

function Pending({
  pending,
  gitlab,
  allowed,
  superadmin,
  onApply,
}: {
  pending: CorePendingUpdate;
  gitlab: boolean;
  allowed: boolean;
  superadmin: boolean;
  onApply: (pending: CorePendingUpdate) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="rounded-lg border border-line bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{t("cp.updates.target")}</p>
          <p className="mt-1 text-sm text-foreground">
            <span className="font-mono">{pending.target_sha.slice(0, 8)}</span>
            <span className="text-muted"> · {t("cp.updates.changes", { count: String(pending.commits.length) })}</span>
            <span className="text-muted"> · {formatMoment(pending.created_at)}</span>
          </p>
        </div>
        <Badge tone={CI_TONE[pending.ci]}>{t(`cp.updates.ci.${pending.ci}` as Key)}</Badge>
        <a
          href={pending.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-lg border border-input px-3 py-2 text-sm text-foreground hover:bg-surface-hover"
        >
          {gitlab ? `${t("cp.updates.view_mr")} !${pending.number}` : `${t("cp.updates.view_pr")} #${pending.number}`}
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
        <Button variant="primary" disabled={!allowed} onClick={() => onApply(pending)}>
          {t("cp.updates.apply")}
        </Button>
      </div>

      {!allowed && <p className="text-xs text-muted">{superadmin ? t("cp.updates.wait_ci") : t("cp.updates.superadmin_only")}</p>}

      {pending.commits.length === 0 ? (
        <p className="text-sm text-muted">{t("cp.updates.no_commits")}</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {pending.commits.map((commit) => (
            <li key={commit.sha} className="flex gap-3 py-2 text-sm">
              <span className="font-mono text-xs text-muted pt-0.5">{commit.sha.slice(0, 8)}</span>
              <span className="min-w-0 flex-1 wrap-break-word text-foreground">{commit.subject}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
