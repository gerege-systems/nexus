"use client";

/**
 * The console's front page in the 2026-10 design (src/shell/theme `dashboard: "v2"`):
 * the operator console mockup's «Платформын эрүүл мэнд», figure for figure,
 * drawn from the same /health read as the classic page (app/cp/page.tsx).
 * A verdict first — is anything wrong, and what version is running — then the
 * four numbers, then what is alerting and failing on the left and the
 * deployment's own facts on the right.
 */

import React from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";
import { Badge, Button, cn } from "@gerege-systems/ui";

import { cp, type Overview } from "@/features/console/api";
import { formatMoment } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { jobDetail, jobName } from "@/features/console/cp-jobs";
import type { useAction } from "@/features/console/action";

const card = "flex min-w-0 flex-col gap-3.5 rounded-2xl border border-line bg-card p-5";
// A table that runs to the card's edges, its rows ruled.
const rows = "-mx-5 -mb-5 flex flex-col";
const row = "grid min-h-14 items-center gap-3 border-t border-background-muted px-5 text-sm";
const head = "min-h-[34px] bg-background-subtle text-[11px] font-bold tracking-[0.05em] text-foreground-subtle uppercase";

export default function HealthV2({
  health,
  updated,
  onReload,
  action,
  superadmin,
}: {
  health: Overview;
  updated: Date;
  onReload: () => Promise<void>;
  action: ReturnType<typeof useAction>;
  superadmin: boolean;
}) {
  const { t } = useI18n();
  const grafana = (path: string) => (health.grafana_url ? `${health.grafana_url}${path}` : "");
  const failing = health.background.filter((job) => !job.ok).length;
  const degraded = health.external.filter((system) => system.state === "red" || system.state === "amber").length;
  const well = health.alerts.length === 0 && failing === 0 && degraded === 0 && health.warnings.length === 0;
  const api = health.api;

  return (
    <div className="flex w-full flex-col gap-5">
      <section
        aria-label={t("cp.section.health")}
        className="flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-card px-6 py-5"
      >
        <span
          aria-hidden
          className={cn(
            "grid size-12 shrink-0 place-items-center rounded-[14px] [&_svg]:size-6",
            well ? "bg-success-soft text-success" : "bg-warning-soft text-warning",
          )}
        >
          {well ? <CheckCircle2 /> : <AlertTriangle />}
        </span>
        <div className="min-w-0">
          <h1 className="m-0 text-[22px] font-bold tracking-[-0.02em] text-foreground">
            {t(well ? "cp.health.ok" : "cp.health.attention")}
          </h1>
          <p className="mt-1 text-[13px] text-subtle">
            {t("cp.health.summary", { alerts: String(health.alerts.length), jobs: String(failing), external: String(degraded) })}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              health.version.platform && `Nexus ${health.version.platform}`,
              health.version.release && `release ${health.version.release}`,
              health.version.migration && `db migration ${health.version.migration}`,
            ]
              .filter(Boolean)
              .map((chip) => (
                <span
                  key={chip as string}
                  className="rounded-md bg-background-muted px-2 py-[3px] font-mono text-[11px] font-semibold text-foreground-muted"
                >
                  {chip}
                </span>
              ))}
          </div>
        </div>
        <div className="ms-auto flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-xs text-subtle">
            <span aria-hidden className="size-2 rounded-full bg-success-solid" />
            {t("cp.health.updated", { time: updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) })}
          </span>
          <Button variant="outline" size="icon" aria-label={t("cp.action.refresh")} onClick={() => void onReload()}>
            <RefreshCw />
          </Button>
          {superadmin && (
            <Button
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
            >
              {t("cp.action.deploy")}
            </Button>
          )}
        </div>
      </section>

      {health.warnings.map((warning) => (
        <p
          key={warning}
          role="status"
          className="m-0 rounded-xl border border-warning-border bg-warning-soft px-4 py-3 text-[13px] text-warning"
        >
          {warning}
        </p>
      ))}
      {!health.monitoring && (
        <p className="m-0 rounded-xl border border-line bg-card px-4 py-3 text-[13px] text-foreground">{t("cp.message.no_monitoring")}</p>
      )}

      {health.monitoring && (
        <div className="grid grid-cols-4 gap-5 max-xl:grid-cols-2 max-sm:grid-cols-1">
          <Kpi label={t("cp.stat.rps")} value={api.read ? api.requests_per_second.toFixed(1) : "—"} />
          <Kpi
            label={t("cp.stat.errors")}
            note={t("cp.stat.threshold", { value: "1%" })}
            bad={api.error_rate > 0.01}
            value={
              api.read ? (
                <>
                  {(api.error_rate * 100).toFixed(2)}
                  <small>%</small>
                </>
              ) : (
                "—"
              )
            }
          />
          <Kpi
            label={t("cp.stat.p95")}
            value={
              api.read ? (
                <>
                  {(api.p95_seconds * 1000).toFixed(0)}
                  <small>ms</small>
                </>
              ) : (
                "—"
              )
            }
          />
          <Kpi label={t("cp.stat.alerts")} note="Alertmanager" bad={health.alerts.length > 0} value={String(health.alerts.length)} />
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] items-start gap-5 max-xl:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card} aria-labelledby="hv-alerts">
            <Head
              id="hv-alerts"
              title={t("cp.section.alerts")}
              count={health.alerts.length}
              tone={health.alerts.length ? "danger" : undefined}
              link={grafana("/alerting/list")}
            />
            <div className={rows}>
              <div className={cn(row, head, "grid-cols-[minmax(0,1fr)_90px_150px]")}>
                <span>{t("cp.field.alert")}</span>
                <span>{t("cp.field.severity")}</span>
                <span className="max-sm:hidden">{t("cp.field.when")}</span>
              </div>
              {health.alerts.map((alert, index) => (
                <div key={index} className={cn(row, "grid-cols-[minmax(0,1fr)_90px_150px]")}>
                  <Text strong={alert.name} sub={alert.summary} />
                  <span className="flex flex-wrap gap-1">
                    <Badge tone={alert.severity === "page" ? "danger" : "warning"}>{alert.severity}</Badge>
                    {alert.silenced && <Badge tone="neutral">{t("cp.state.silenced")}</Badge>}
                  </span>
                  <span className="text-[13px] text-subtle tabular-nums max-sm:hidden">{formatMoment(alert.starts_at)}</span>
                </div>
              ))}
              {health.alerts.length === 0 && (
                <p className="m-0 border-t border-background-muted px-5 py-5 text-center text-[13px] text-subtle">
                  {t("cp.message.no_alerts")}
                </p>
              )}
            </div>
          </section>

          <section className={card} aria-labelledby="hv-jobs">
            <Head
              id="hv-jobs"
              title={t("cp.section.background")}
              badge={failing ? t("cp.health.failing_jobs", { n: String(failing) }) : undefined}
              href="/cp/ops/jobs"
            />
            <div className={rows}>
              <div className={cn(row, head, "grid-cols-[minmax(0,1fr)_130px_100px_minmax(0,1fr)]")}>
                <span>{t("cp.field.job")}</span>
                <span>{t("cp.field.last_run")}</span>
                <span>{t("cp.field.state")}</span>
                <span className="max-sm:hidden" />
              </div>
              {health.background.map((job) => (
                <div key={job.name} className={cn(row, "grid-cols-[minmax(0,1fr)_130px_100px_minmax(0,1fr)]")}>
                  <b className="truncate font-semibold text-foreground">{jobName(job.name, t)}</b>
                  <span className="text-[13px] text-subtle tabular-nums">{formatMoment(job.last_run) || "—"}</span>
                  <span>
                    <Badge tone={job.ok ? "success" : "danger"}>{job.ok ? t("cp.state.ok") : t("cp.state.failing")}</Badge>
                  </span>
                  <span className="truncate text-[13px] text-foreground-muted max-sm:hidden">
                    {[jobDetail(job.detail, t), job.pending > 0 ? String(job.pending) : ""].filter(Boolean).join(" · ")}
                  </span>
                </div>
              ))}
              {health.background.length === 0 && (
                <p className="m-0 border-t border-background-muted px-5 py-5 text-center text-[13px] text-subtle">
                  {t("cp.message.no_activity")}
                </p>
              )}
            </div>
          </section>

          {health.tenant_trouble.length > 0 && (
            <section className={card} aria-labelledby="hv-tenants">
              <Head id="hv-tenants" title={t("cp.section.tenant_trouble")} count={health.tenant_trouble.length} href="/cp/tenants" />
              <div className={rows}>
                <div className={cn(row, head, "grid-cols-[minmax(0,1fr)_80px_minmax(0,1.4fr)]")}>
                  <span>{t("cp.field.organisation")}</span>
                  <span>{t("cp.field.failures")}</span>
                  <span className="max-sm:hidden">{t("cp.field.action")}</span>
                </div>
                {health.tenant_trouble.map((trouble) => (
                  <Link
                    key={trouble.tenant_id}
                    href={`/cp/tenants/${trouble.tenant_id}`}
                    className={cn(
                      row,
                      "grid-cols-[minmax(0,1fr)_80px_minmax(0,1.4fr)] text-foreground no-underline hover:bg-background-subtle",
                    )}
                  >
                    <b className="truncate font-semibold">{trouble.name || trouble.tenant_id}</b>
                    <span className="font-semibold text-danger tabular-nums">{trouble.failures}</span>
                    <span className="truncate font-mono text-xs text-foreground-muted max-sm:hidden">{trouble.sample}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          {health.external.length > 0 && (
            <section className={card} aria-labelledby="hv-external">
              <Head id="hv-external" title={t("cp.section.external")} link={grafana("/d/nexus-external")} />
              <div className={rows}>
                <div className={cn(row, head, "min-h-[30px] grid-cols-[16px_minmax(0,1fr)_minmax(70px,auto)_70px]")}>
                  <span />
                  <span>{t("cp.field.system")}</span>
                  <span className="text-end">{t("cp.stat.errors")}</span>
                  <span className="text-end">p95</span>
                </div>
                {health.external.map((system) => {
                  const bad = system.state === "red";
                  return (
                    <div key={system.system} className={cn(row, "min-h-12 grid-cols-[16px_minmax(0,1fr)_minmax(70px,auto)_70px]")}>
                      <span
                        aria-label={t(`cp.state.${system.state}` as Parameters<typeof t>[0])}
                        className={cn("size-2 rounded-full", dot(system.state))}
                      />
                      <b className="truncate font-semibold text-foreground">{system.system}</b>
                      {system.measured ? (
                        <>
                          <span
                            className={cn("text-end text-[13px] tabular-nums", bad ? "font-semibold text-danger" : "text-foreground-muted")}
                          >
                            {(system.error_rate * 100).toFixed(1)}%
                          </span>
                          <span
                            className={cn("text-end text-[13px] tabular-nums", bad ? "font-semibold text-danger" : "text-foreground-muted")}
                          >
                            {seconds(system.p95_seconds)}
                          </span>
                        </>
                      ) : (
                        <span className="col-span-2 text-end text-[13px] text-subtle">{t("cp.state.unmeasured")}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {health.infra.length > 0 && (
            <section className={card} aria-labelledby="hv-infra">
              <Head id="hv-infra" title={t("cp.section.infra")} link={grafana("/d/nexus-infra")} />
              <div className="grid grid-cols-2 gap-3 max-sm:grid-cols-1">
                {health.infra.map((gauge) => {
                  const warn = gauge.state === "amber" || gauge.state === "red";
                  return (
                    <div key={gauge.name} className="flex flex-col gap-2 rounded-xl border border-background-muted px-3.5 py-3">
                      <span className="flex justify-between gap-2 text-xs font-semibold text-subtle">
                        <span className="truncate">{gauge.name}</span>
                        {gauge.warning > 0 && (
                          <span className="shrink-0">{t("cp.stat.threshold", { value: `${gauge.warning}${gauge.unit}` })}</span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-xl font-bold tabular-nums",
                          warn ? "text-warning" : "text-foreground",
                          !gauge.measured && "text-sm font-semibold text-subtle",
                        )}
                      >
                        {gauge.measured ? `${gauge.value.toFixed(0)}${gauge.unit}` : t("cp.state.unmeasured")}
                      </span>
                      {gauge.measured && gauge.unit === "%" && (
                        <span aria-hidden className="relative h-1.5 rounded-full bg-background-muted">
                          <i
                            className={cn("absolute inset-y-0 left-0 rounded-full", warn ? "bg-warning-solid" : "bg-success-solid")}
                            style={{ width: `${Math.min(100, gauge.value)}%` }}
                          />
                          {gauge.warning > 0 && (
                            <em
                              className="absolute -top-[3px] -bottom-[3px] w-0.5 rounded-sm bg-foreground-subtle"
                              style={{ left: `${Math.min(100, gauge.warning)}%` }}
                            />
                          )}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          <section className={card} aria-labelledby="hv-backups">
            <Head id="hv-backups" title={t("cp.section.backups")} href="/cp/ops/backups" />
            {!health.backups.read || !health.backups.configured ? (
              <p className="m-0 rounded-xl border border-warning-border bg-warning-soft px-3 py-2 text-[13px] text-warning">
                {t(health.backups.read ? "cp.message.no_backups" : "cp.message.backups_unread")}
              </p>
            ) : (
              <dl className="m-0 flex flex-col">
                <Fact
                  label={t("cp.field.last_backup")}
                  tone={health.backups.last_ok ? undefined : "text-danger"}
                  value={`${formatMoment(health.backups.last_backup_at)} · ${health.backups.last_size_mb.toFixed(1)} MB`}
                />
                <Fact
                  label={t("cp.field.last_restore_test")}
                  tone={health.backups.last_restore_test_at ? undefined : "text-warning"}
                  value={formatMoment(health.backups.last_restore_test_at) || t("cp.message.never_tested")}
                />
              </dl>
            )}
            <Button
              variant="outline"
              className="self-start"
              onClick={() =>
                action.run({
                  title: t("cp.action.record_restore_test"),
                  detail: t("cp.hint.restore_test"),
                  perform: () => cp.recordRestoreTest(""),
                  onDone: onReload,
                })
              }
            >
              {t("cp.action.record_restore_test")}
            </Button>
          </section>

          <section className={card} aria-labelledby="hv-catalog">
            <Head id="hv-catalog" title={t("cp.section.catalog")} count={health.catalog.apps.length} />
            <dl className="m-0 flex flex-col">
              <Fact
                label={t("cp.field.last_sync")}
                tone={health.catalog.ok ? undefined : "text-danger"}
                value={formatMoment(health.catalog.last_sync_at) || health.catalog.detail || "—"}
              />
            </dl>
            <div className="flex flex-col gap-1.5">
              {health.catalog.apps.map((app) => (
                <div key={app.app_id} className="flex items-center gap-2 text-[13px]">
                  <span className="min-w-0 flex-1 truncate text-foreground">{app.name}</span>
                  {Object.entries(app.versions).map(([version, count]) => (
                    <span
                      key={version}
                      className="rounded-md bg-background-muted px-2 py-[3px] font-mono text-[11px] font-semibold text-foreground-muted"
                    >
                      {version}×{count}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              className="self-start"
              onClick={() =>
                action.run({
                  title: t("cp.action.sync_catalog"),
                  detail: t("cp.hint.sync_catalog"),
                  perform: () => cp.syncCatalog(),
                  onDone: onReload,
                })
              }
            >
              {t("cp.action.sync_catalog")}
            </Button>
          </section>
        </div>
      </div>

      {action.dialog}
    </div>
  );
}

function Kpi({ label, note, value, bad }: { label: string; note?: string; value: React.ReactNode; bad?: boolean }) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-card px-5 py-[18px]">
      <span className="flex items-center justify-between gap-2 text-[13px] font-semibold text-foreground-muted">
        {label}
        {note && <small className="text-[11px] font-medium text-foreground-subtle">{note}</small>}
      </span>
      <span
        className={cn(
          "text-[30px] leading-[1.1] font-bold tracking-[-0.03em] tabular-nums [&_small]:ms-1 [&_small]:text-[15px] [&_small]:font-semibold [&_small]:text-subtle",
          bad ? "text-danger" : "text-foreground",
        )}
      >
        {value}
      </span>
    </div>
  );
}

/** A card's heading: the title, a count or a word beside it, and a way deeper. */
function Head({
  id,
  title,
  count,
  tone,
  badge,
  href,
  link,
}: {
  id: string;
  title: string;
  count?: number;
  tone?: "danger";
  badge?: string;
  href?: string;
  link?: string;
}) {
  const { t } = useI18n();
  const deeper =
    "ms-auto inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-[13px] font-semibold text-accent no-underline hover:bg-accent-soft";
  return (
    <div className="flex min-h-7 items-center gap-2">
      <h2 id={id} className="m-0 text-[15px] font-bold text-foreground">
        {title}
      </h2>
      {count !== undefined && (
        <span
          className={cn(
            "rounded-full px-2 py-px text-xs font-semibold",
            tone === "danger" ? "bg-danger-solid text-on-accent" : "bg-background-muted text-subtle",
          )}
        >
          {count}
        </span>
      )}
      {badge && <Badge tone="warning">{badge}</Badge>}
      {link ? (
        <a href={link} target="_blank" rel="noopener noreferrer" className={deeper}>
          Grafana
          <ExternalLink className="size-3" aria-hidden />
        </a>
      ) : href ? (
        <Link href={href} className={deeper} aria-label={`${title} — ${t("base.action.open")}`}>
          {t("base.action.open")} →
        </Link>
      ) : null}
    </div>
  );
}

function Text({ strong, sub }: { strong: string; sub?: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <b className="truncate font-semibold text-foreground">{strong}</b>
      {sub && <span className="truncate text-xs text-subtle">{sub}</span>}
    </span>
  );
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="grid grid-cols-[150px_minmax(0,1fr)] gap-3 border-t border-background-muted py-[9px] text-[13px] first:border-t-0">
      <dt className="text-subtle">{label}</dt>
      <dd className={cn("m-0 font-semibold", tone ?? "text-foreground")}>{value}</dd>
    </div>
  );
}

function seconds(value: number): string {
  return value >= 1 ? `${value.toFixed(1)} s` : `${(value * 1000).toFixed(0)} ms`;
}

function dot(state: string): string {
  if (state === "unknown") return "bg-line-strong";
  return state === "red" ? "bg-danger-solid" : state === "amber" ? "bg-warning-solid" : "bg-success-solid";
}
