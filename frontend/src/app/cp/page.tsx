"use client";

/**
 * The console's front page: is the platform well?
 *
 * A summary and not a dashboard. Everything on it is either a number somebody
 * would want in the first five seconds — requests, errors, latency, the
 * government systems, what is alerting — or a fact about this deployment that
 * has no other home: what version is running, when the last backup was, which
 * background jobs have quietly stopped.
 *
 * Every panel that has a deeper version links into Grafana. This screen is
 * deliberately never the place an investigation happens, because a summary
 * that grows into a dashboard becomes a dashboard nobody maintains.
 */

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bell,
  Boxes,
  Building2,
  DatabaseBackup,
  ExternalLink,
  Globe,
  RefreshCw,
  Rocket,
  Server,
  Timer,
} from "lucide-react";
import { CardHead, StatCard } from "@/shared/card-parts";
import { useConsole } from "@/features/console/console";
import { useAction } from "@/features/console/action";
import { cp, type Overview } from "@/features/console/api";
import { describeError } from "@/shared/api/error";
import { Badge, Card, Spinner, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@gerege-systems/ui";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { jobDetail, jobName } from "@/features/console/cp-jobs";
import { useDashboardDesign } from "@/shell/theme";
import HealthV2 from "@/features/console/health-v2";
import HealthPhone from "@/features/console/phone/health-phone";
import { usePhone } from "@/shared/hooks/use-phone";

export default function Health() {
  const { t } = useI18n();
  const { operator } = useConsole();
  const action = useAction();
  const [health, setHealth] = useState<Overview | null>(null);
  const [failure, setFailure] = useState("");
  const [updated, setUpdated] = useState(() => new Date());
  const design = useDashboardDesign();
  const phone = usePhone();

  const load = useCallback(async () => {
    try {
      setHealth(await cp.health());
      setUpdated(new Date());
      setFailure("");
    } catch (error) {
      setFailure(describeError(error, t));
    }
  }, [t]);

  useEffect(() => {
    void load();
    // A minute. The alerting stack is what wakes anybody up; this screen is
    // what somebody watches while they work, and a page that re-renders every
    // few seconds is one that cannot be read.
    const timer = setInterval(() => void load(), 60_000);
    return () => clearInterval(timer);
  }, [load]);

  if (failure) {
    return (
      <p role="alert" className="text-sm rounded-lg bg-danger-soft text-danger border border-danger-border px-3 py-2">
        {failure}
      </p>
    );
  }
  if (!health) {
    return (
      <p role="status" className="flex items-center gap-2 text-sm text-muted">
        <Spinner size="md" decorative />
        {t("base.message.loading")}
      </p>
    );
  }
  const props = { health, updated, onReload: load, action, superadmin: operator.role === "superadmin" };
  if (phone) return <HealthPhone {...props} />;
  if (design !== "classic") return <HealthV2 {...props} />;

  const grafana = (path: string) => (health.grafana_url ? `${health.grafana_url}${path}` : "");

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1">
          <h1 className="text-2xl font-semibold text-foreground">{t("cp.section.health")}</h1>
          <p className="mt-1 text-sm text-muted">
            {health.version.platform}
            {health.version.release ? ` · ${health.version.release}` : ""}
            {health.version.migration ? ` · db ${health.version.migration}` : ""}
          </p>
        </div>
        {operator.role === "superadmin" && (
          <button
            type="button"
            onClick={() =>
              action.run({
                title: t("cp.action.deploy"),
                detail: t("cp.hint.deploy"),
                danger: true,
                perform: async () => {
                  const { url } = await cp.deploy("main");
                  window.open(url, "_blank", "noopener");
                },
              })
            }
            className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-on-accent hover:brightness-105 max-md:h-12 max-md:w-full max-md:justify-center max-md:rounded-2xl max-md:font-bold"
          >
            <Rocket className="w-4 h-4" />
            {t("cp.action.deploy")}
          </button>
        )}
      </div>

      {health.warnings.map((warning) => (
        <p key={warning} className="text-sm rounded-lg bg-warning-soft border border-warning-border text-warning px-4 py-3">
          {warning}
        </p>
      ))}

      {!health.monitoring && (
        <p className="text-sm rounded-lg bg-surface-2 border border-line text-foreground px-4 py-3">{t("cp.message.no_monitoring")}</p>
      )}

      {health.monitoring && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            index={0}
            icon={<Activity />}
            label={t("cp.stat.rps")}
            value={health.api.read ? health.api.requests_per_second.toFixed(1) : "—"}
          />
          <StatCard
            index={1}
            icon={<AlertTriangle />}
            label={t("cp.stat.errors")}
            value={
              <span className={health.api.error_rate > 0.01 ? "text-danger" : undefined}>
                {health.api.read ? `${(health.api.error_rate * 100).toFixed(2)}%` : "—"}
              </span>
            }
          />
          <StatCard
            index={2}
            icon={<Server />}
            label={t("cp.stat.p95")}
            value={health.api.read ? `${(health.api.p95_seconds * 1000).toFixed(0)} ms` : "—"}
          />
        </div>
      )}

      {/* Two columns, as the v2 page has them: what is going wrong on the
          left, the deployment's own facts on the right — so a wide screen is
          not a stack of half-empty bands. */}
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          {health.alerts.length > 0 && (
            <Card padding="none" className="overflow-hidden">
              <CardHead icon={<Bell />} title={t("cp.section.alerts")} />
              <Table containerClassName="rounded-none border-0">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("cp.field.alert")}</TableHead>
                    <TableHead>{t("cp.field.severity")}</TableHead>
                    <TableHead>{t("cp.field.when")}</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {health.alerts.map((alert, index) => (
                    <TableRow key={index}>
                      <TableCell>
                        <strong className="text-foreground">{alert.name}</strong>
                        <span className="block text-xs text-muted">{alert.summary}</span>
                      </TableCell>
                      <TableCell>
                        <Badge tone={alert.severity === "page" ? "danger" : "warning"}>{alert.severity}</Badge>
                      </TableCell>
                      <TableCell>{formatMoment(alert.starts_at)}</TableCell>
                      <TableCell>{alert.silenced && <Badge tone="neutral">{t("cp.state.silenced")}</Badge>}</TableCell>
                    </TableRow>
                  ))}
                  {health.alerts.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                        {t("cp.message.no_alerts")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          )}

          <Card padding="none" className="overflow-hidden">
            <CardHead icon={<Timer />} title={t("cp.section.background")} />
            <Table containerClassName="rounded-none border-0">
              <TableHeader>
                <TableRow>
                  <TableHead>{t("cp.field.job")}</TableHead>
                  <TableHead>{t("cp.field.last_run")}</TableHead>
                  <TableHead>{t("cp.field.state")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {health.background.map((job) => (
                  <TableRow key={job.name}>
                    <TableCell>
                      {/* The job's own name when the dictionary has one; its key otherwise,
                          so a job added later shows up rather than rendering an empty cell. */}
                      {jobName(job.name, t)}
                    </TableCell>
                    <TableCell>{formatMoment(job.last_run) || "—"}</TableCell>
                    <TableCell>
                      <Badge tone={job.ok ? "success" : "danger"}>{job.ok ? t("cp.state.ok") : t("cp.state.failing")}</Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted">
                      {[jobDetail(job.detail, t), job.pending > 0 ? String(job.pending) : ""].filter(Boolean).join(" · ")}
                    </TableCell>
                  </TableRow>
                ))}
                {health.background.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="py-8 text-center text-foreground-muted">
                      {t("cp.message.no_activity")}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>

          {health.tenant_trouble.length > 0 && (
            <Card padding="none" className="overflow-hidden">
              <CardHead icon={<Building2 />} title={t("cp.section.tenant_trouble")} />
              <Table containerClassName="rounded-none border-0">
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("cp.field.organisation")}</TableHead>
                    <TableHead>{t("cp.field.failures")}</TableHead>
                    <TableHead>{t("cp.field.action")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {health.tenant_trouble.map((row) => (
                    <TableRow key={row.tenant_id}>
                      <TableCell>
                        <Link href={`/cp/tenants/${row.tenant_id}`} className="hover:underline text-foreground">
                          {row.name || row.tenant_id}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular-nums">{row.failures}</TableCell>
                      <TableCell className="text-xs text-muted font-mono">{row.sample}</TableCell>
                    </TableRow>
                  ))}
                  {health.tenant_trouble.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={3} className="py-8 text-center text-foreground-muted">
                        {t("cp.message.no_activity")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {health.external.length > 0 && (
            <Card padding="none" className="overflow-hidden">
              <CardHead
                icon={<Globe />}
                title={t("cp.section.external")}
                action={grafana("/d/nexus-external") ? <DeepLink href={grafana("/d/nexus-external")} /> : undefined}
              />
              <div className="p-4 grid grid-cols-2 gap-3">
                {health.external.map((system) => (
                  <div key={system.system} className="min-w-0 rounded-xl bg-surface-2 px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-2.5 h-2.5 rounded-full ${dot(system.state)}`} />
                      <strong className="text-sm text-foreground">{system.system}</strong>
                    </div>
                    <p className="mt-1 text-xs text-muted tabular-nums">
                      {system.measured
                        ? `${(system.error_rate * 100).toFixed(1)}% · ${(system.p95_seconds * 1000).toFixed(0)} ms`
                        : t("cp.state.unmeasured")}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {health.infra.length > 0 && (
            <Card padding="none" className="overflow-hidden">
              <CardHead
                icon={<Server />}
                title={t("cp.section.infra")}
                action={grafana("/d/nexus-infra") ? <DeepLink href={grafana("/d/nexus-infra")} /> : undefined}
              />
              <div className="p-4 grid gap-3 grid-cols-2">
                {health.infra.map((gauge) => (
                  <div key={gauge.name} className="rounded-xl bg-surface-2 px-3 py-2">
                    <p className="text-xs uppercase tracking-wide text-muted">{gauge.name}</p>
                    <p className={`mt-1 text-2xl font-semibold tracking-tight tabular-nums ${textFor(gauge.state)}`}>
                      {gauge.measured ? `${gauge.value.toFixed(1)}${gauge.unit}` : t("cp.state.unmeasured")}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          )}

          <Card padding="none" className="overflow-hidden">
            <CardHead icon={<DatabaseBackup />} title={t("cp.section.backups")} />
            <div className="p-4 space-y-2 text-sm">
              {!health.backups.read || !health.backups.configured ? (
                <p className="rounded-lg bg-warning-soft border border-warning-border text-warning px-3 py-2">
                  {t(health.backups.read ? "cp.message.no_backups" : "cp.message.backups_unread")}
                </p>
              ) : (
                <>
                  <Row
                    label={t("cp.field.last_backup")}
                    value={`${formatMoment(health.backups.last_backup_at)} · ${health.backups.last_size_mb.toFixed(1)} MB`}
                    tone={health.backups.last_ok ? undefined : "danger"}
                  />
                  <Row
                    label={t("cp.field.last_restore_test")}
                    value={formatMoment(health.backups.last_restore_test_at) || t("cp.message.never_tested")}
                    tone={health.backups.last_restore_test_at ? undefined : "warning"}
                  />
                </>
              )}
              <button
                type="button"
                onClick={() =>
                  action.run({
                    title: t("cp.action.record_restore_test"),
                    detail: t("cp.hint.restore_test"),
                    perform: () => cp.recordRestoreTest(""),
                    onDone: load,
                  })
                }
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm hover:bg-surface-hover"
              >
                <DatabaseBackup className="w-4 h-4" />
                {t("cp.action.record_restore_test")}
              </button>
            </div>
          </Card>

          <Card padding="none" className="overflow-hidden">
            <CardHead icon={<Boxes />} title={t("cp.section.catalog")} />
            <div className="p-4 space-y-2 text-sm">
              <Row
                label={t("cp.field.last_sync")}
                value={formatMoment(health.catalog.last_sync_at) || health.catalog.detail || "—"}
                tone={health.catalog.ok ? undefined : "danger"}
              />
              <div className="pt-2 space-y-1">
                {health.catalog.apps.map((app) => (
                  <div key={app.app_id} className="flex items-center gap-2 text-xs">
                    <Boxes className="w-3 h-3 text-muted" />
                    <span className="flex-1 truncate text-foreground">{app.name}</span>
                    <span className="text-muted font-mono">
                      {Object.entries(app.versions)
                        .map(([version, count]) => `${version}×${count}`)
                        .join("  ")}
                    </span>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  action.run({
                    title: t("cp.action.sync_catalog"),
                    detail: t("cp.hint.sync_catalog"),
                    perform: () => cp.syncCatalog(),
                    onDone: load,
                  })
                }
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-input px-3 py-2 text-sm hover:bg-surface-hover"
              >
                <RefreshCw className="w-4 h-4" />
                {t("cp.action.sync_catalog")}
              </button>
            </div>
          </Card>
        </div>
      </div>

      {action.dialog}
    </div>
  );
}

/** How loudly a figure asks to be read: the design system's status tones. */
type StatTone = "danger" | "warning" | "success";

function Row({ label, value, tone }: { label: string; value: string; tone?: StatTone }) {
  return (
    <div className="flex items-baseline gap-3">
      <span className="text-xs uppercase tracking-wide text-muted w-40 shrink-0">{label}</span>
      <span className={tone === "danger" ? "text-danger" : tone === "warning" ? "text-warning" : "text-foreground"}>{value}</span>
    </div>
  );
}

function DeepLink({ href }: { href: string }) {
  const { t } = useI18n();
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs text-muted hover:text-foreground"
    >
      {t("cp.action.open_grafana")}
      <ExternalLink className="w-3 h-3" />
    </a>
  );
}

function dot(state: string): string {
  if (state === "unknown") return "bg-line-strong";
  return state === "red" ? "bg-danger-solid" : state === "amber" ? "bg-warning-solid" : "bg-success-solid";
}

function textFor(state: string): string {
  if (state === "unknown") return "text-subtle";
  return state === "red" ? "text-danger" : state === "amber" ? "text-warning" : "text-foreground";
}
