"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The dashboard's «Эрүүл мэнд» tab (/cp) on a phone, as the 2026-10 mobile
// prototype draws it: a verdict card with the version and when it was read,
// then the platform's parts as rows with a status pill each. Drawn from the
// same /health read as the board (app/cp/page.tsx).

import type { ReactNode } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  Bell,
  Boxes,
  Building2,
  Check,
  DatabaseBackup,
  ExternalLink,
  Globe,
  RefreshCw,
  Rocket,
  Server,
  Timer,
} from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { cp, type Overview } from "@/portals/admin/console/api";
import type { useAction } from "@/portals/admin/console/action";
import { jobDetail, jobName } from "@/portals/admin/console/cp-jobs";
import { formatMoment } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneCard, PhoneLabel } from "@/shared/phone-ui";
import { Pill, type PillTone } from "@/portals/admin/console/phone/pill";

const k = (key: string) => key as TranslationKey;
/** green/amber/red/unknown, as /health reports a measured thing. */
const toneOf = (state: string): PillTone => (state === "red" ? "red" : state === "amber" ? "amber" : state === "green" ? "teal" : "slate");

type Row = { key: string; icon: ReactNode; name: string; sub?: string; tone: PillTone; status: string; href?: string };

export default function HealthPhone({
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
  const failing = health.background.filter((job) => !job.ok).length;
  const degraded = health.external.filter((system) => system.state === "red" || system.state === "amber").length;
  const well = health.alerts.length === 0 && failing === 0 && degraded === 0 && health.warnings.length === 0;
  const ok = t("cp.state.ok");
  const api = health.api;
  const ms = (seconds: number) => `${(seconds * 1000).toFixed(0)} ms`;

  const platform: Row[] = [];
  if (health.monitoring)
    platform.push({
      key: "api",
      icon: <Activity />,
      name: t(k("cp.m.health.api")),
      sub: api.read
        ? `${api.requests_per_second.toFixed(1)}/s · ${(api.error_rate * 100).toFixed(2)}% · p95 ${ms(api.p95_seconds)}`
        : undefined,
      tone: !api.read ? "slate" : api.error_rate > 0.01 ? "red" : "teal",
      status: !api.read ? t("cp.state.unknown") : api.error_rate > 0.01 ? t("cp.state.failing") : ok,
    });
  const backups = health.backups;
  const backupsKnown = backups.read && backups.configured;
  platform.push({
    key: "backups",
    icon: <DatabaseBackup />,
    name: t("cp.section.backups"),
    sub: backupsKnown
      ? `${formatMoment(backups.last_backup_at)} · ${backups.last_size_mb.toFixed(1)} MB`
      : t(backups.read ? "cp.message.no_backups" : "cp.message.backups_unread"),
    tone: !backupsKnown ? "amber" : backups.last_ok ? "teal" : "red",
    status: !backupsKnown ? t("cp.state.amber") : backups.last_ok ? ok : t("cp.state.failing"),
    href: "/cp/ops/backups",
  });
  platform.push({
    key: "catalog",
    icon: <Boxes />,
    name: t("cp.section.catalog"),
    sub: formatMoment(health.catalog.last_sync_at) || health.catalog.detail || undefined,
    tone: health.catalog.ok ? "teal" : "red",
    status: health.catalog.ok ? ok : t("cp.state.failing"),
  });

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: t("cp.section.alerts"),
      rows: health.alerts.map((alert, index) => ({
        key: `${alert.name}-${index}`,
        icon: <Bell />,
        name: alert.name,
        sub: [alert.summary, formatMoment(alert.starts_at)].filter(Boolean).join(" · "),
        tone: alert.silenced ? "slate" : alert.severity === "page" ? "red" : "amber",
        status: alert.silenced ? t("cp.state.silenced") : alert.severity,
      })),
    },
    { title: t("cp.section.health"), rows: platform },
    {
      title: t("cp.section.external"),
      rows: health.external.map((system) => ({
        key: system.system,
        icon: <Globe />,
        name: system.system,
        sub: system.measured ? `${(system.error_rate * 100).toFixed(1)}% · p95 ${ms(system.p95_seconds)}` : undefined,
        tone: toneOf(system.state),
        status: t(`cp.state.${system.state}` as TranslationKey),
      })),
    },
    {
      title: t("cp.section.infra"),
      rows: health.infra.map((gauge) => ({
        key: gauge.name,
        icon: <Server />,
        name: gauge.name,
        sub: gauge.measured ? `${gauge.value.toFixed(1)}${gauge.unit}` : undefined,
        tone: toneOf(gauge.state),
        status: t(`cp.state.${gauge.state}` as TranslationKey),
      })),
    },
    {
      title: t("cp.section.background"),
      rows: health.background.map((job) => ({
        key: job.name,
        icon: <Timer />,
        name: jobName(job.name, t),
        sub: [formatMoment(job.last_run), jobDetail(job.detail, t), job.pending > 0 ? String(job.pending) : ""].filter(Boolean).join(" · "),
        tone: job.ok ? "teal" : "red",
        status: job.ok ? ok : t("cp.state.failing"),
        href: "/cp/ops/jobs",
      })),
    },
    {
      title: t("cp.section.tenant_trouble"),
      rows: health.tenant_trouble.map((trouble) => ({
        key: trouble.tenant_id,
        icon: <Building2 />,
        name: trouble.name || trouble.tenant_id,
        sub: trouble.sample,
        tone: "red",
        status: String(trouble.failures),
        href: `/cp/tenants/${trouble.tenant_id}`,
      })),
    },
  ];

  const actions: { key: string; icon: ReactNode; label: string; onClick?: () => void; href?: string; danger?: boolean }[] = [
    { key: "refresh", icon: <RefreshCw />, label: t("cp.action.refresh"), onClick: () => void onReload() },
    {
      key: "restore",
      icon: <DatabaseBackup />,
      label: t("cp.action.record_restore_test"),
      onClick: () =>
        action.run({
          title: t("cp.action.record_restore_test"),
          detail: t("cp.hint.restore_test"),
          perform: () => cp.recordRestoreTest(""),
          onDone: onReload,
        }),
    },
    {
      key: "sync",
      icon: <Boxes />,
      label: t("cp.action.sync_catalog"),
      onClick: () =>
        action.run({
          title: t("cp.action.sync_catalog"),
          detail: t("cp.hint.sync_catalog"),
          perform: () => cp.syncCatalog(),
          onDone: onReload,
        }),
    },
  ];
  if (health.grafana_url)
    actions.push({ key: "grafana", icon: <ExternalLink />, label: t("cp.action.open_grafana"), href: health.grafana_url });
  if (superadmin)
    actions.push({
      key: "deploy",
      icon: <Rocket />,
      label: t("cp.action.deploy"),
      danger: true,
      onClick: () =>
        action.run({
          title: t("cp.action.deploy"),
          detail: t("cp.hint.deploy"),
          danger: true,
          perform: async () => {
            const { url } = await cp.deploy("main");
            window.open(url, "_blank", "noopener");
          },
        }),
    });

  const time = updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <section
        aria-label={t("cp.section.health")}
        className={cn(
          "flex items-center gap-3 rounded-[24px] border border-[var(--tone-line)] bg-[linear-gradient(165deg,var(--tone-soft),var(--card)_70%)] p-[18px]",
          well ? "tone-teal" : "tone-amber",
        )}
      >
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tone-fg)] text-on-accent [&>svg]:size-[22px]"
        >
          {well ? <Check strokeWidth={2.6} /> : <AlertTriangle strokeWidth={2.2} />}
        </span>
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="text-[17px] font-extrabold text-[var(--tone-ink)]">{well ? t("web.phone.all_well") : t("cp.health.attention")}</b>
          {well ? null : (
            <span className="text-xs text-muted">
              {t("cp.health.summary", { alerts: String(health.alerts.length), jobs: String(failing), external: String(degraded) })}
            </span>
          )}
          <span className="text-xs text-muted">
            {[health.version.platform && `v${health.version.platform}`, t(k("cp.m.health.checked"), { time })].filter(Boolean).join(" · ")}
          </span>
        </span>
      </section>

      {health.warnings.map((warning) => (
        <p
          key={warning}
          role="status"
          className="m-0 rounded-[14px] border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[13px] text-warning"
        >
          {warning}
        </p>
      ))}
      {!health.monitoring ? (
        <p className="m-0 rounded-[14px] border border-line bg-surface px-3.5 py-2.5 text-[13px] text-foreground">
          {t("cp.message.no_monitoring")}
        </p>
      ) : null}

      {sections
        .filter((section) => section.rows.length)
        .map((section) => (
          <section key={section.title} className="flex flex-col gap-2">
            <PhoneLabel>{section.title}</PhoneLabel>
            <PhoneCard>
              {section.rows.map((row) => (
                <ServiceRow key={row.key} row={row} />
              ))}
            </PhoneCard>
          </section>
        ))}

      <PhoneCard>
        {actions.map((item) => {
          const className = cn(
            "flex min-h-[52px] w-full items-center gap-3 border-b border-line px-4 text-start text-sm font-bold last:border-b-0 [&>svg]:size-[18px] [&>svg]:shrink-0",
            item.danger ? "text-danger" : "text-accent-subtle-foreground",
          );
          return item.href ? (
            <a key={item.key} href={item.href} target="_blank" rel="noopener noreferrer" className={className}>
              {item.icon}
              {item.label}
            </a>
          ) : (
            <button key={item.key} type="button" onClick={item.onClick} className={className}>
              {item.icon}
              {item.label}
            </button>
          );
        })}
      </PhoneCard>
      {action.dialog}
    </>
  );
}

function ServiceRow({ row }: { row: Row }) {
  const body = (
    <>
      <span
        aria-hidden
        className="grid size-[38px] shrink-0 place-items-center rounded-xl bg-background-muted text-muted [&>svg]:size-[18px]"
      >
        {row.icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="truncate text-sm font-bold text-foreground">{row.name}</b>
        {row.sub ? <span className="truncate text-xs text-subtle">{row.sub}</span> : null}
      </span>
      <Pill tone={row.tone}>{row.status}</Pill>
    </>
  );
  const className = "flex min-h-[62px] items-center gap-3 border-b border-line px-4 py-2.5 text-start last:border-b-0";
  return row.href ? (
    <Link href={row.href} className={className}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}
