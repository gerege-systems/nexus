"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The organisations (/cp/tenants) on a phone, as the 2026-10 mobile prototype
// draws them: the state filter, the search and a card per organisation. The
// page (app/cp/tenants) keeps the data, the search and the new-organisation
// dialog; this only draws them.

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

import type { TenantSummary } from "@/portals/admin/console/api";
import { formatDay, relativeDate } from "@/shared/datetime";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { PhoneFilter, PhonePageHead, PhoneSearch } from "@/shared/phone-ui";
import { initialsOf } from "@/shell/user-menu";
import { Pill } from "@/portals/admin/console/phone/pill";

const k = (key: string) => key as TranslationKey;
type State = "" | "active" | "suspended" | "deleting";

export default function TenantsPhone({
  shown,
  counts,
  state,
  setState,
  search,
  setSearch,
  loading,
  failure,
  onCreate,
  dialog,
}: {
  shown: TenantSummary[];
  counts: Record<Exclude<State, "">, number>;
  state: State;
  setState: (state: State) => void;
  search: string;
  setSearch: (search: string) => void;
  loading: boolean;
  failure: string;
  /** Absent for an operator who may not open one. */
  onCreate?: () => void;
  /** The new-organisation dialog, when open. */
  dialog?: ReactNode;
}) {
  const { t } = useI18n();
  const options = [
    { key: "all", label: t("base.label.all"), n: counts.active + counts.suspended + counts.deleting },
    ...(["active", "suspended", "deleting"] as const).map((key) => ({ key, label: t(`cp.state.${key}`), n: counts[key] })),
  ];
  return (
    <>
      <PhonePageHead
        title={t("cp.section.tenants")}
        sub={t(k("cp.m.tenants.sub"))}
        action={onCreate ? { label: t(k("cp.m.tenants.add")), onClick: onCreate } : undefined}
      />
      <PhoneFilter
        options={options}
        value={state || "all"}
        onChange={(key) => setState(key === "all" ? "" : (key as State))}
        summary={t(k("cp.m.tenants.count"), { n: String(shown.length) })}
      />
      <PhoneSearch value={search} onChange={setSearch} placeholder={t("cp.field.search")} />
      {failure ? (
        <p role="alert" className="m-0 rounded-[14px] border border-danger-border bg-danger-soft px-3.5 py-2.5 text-[13px] text-danger">
          {t("cp.message.load_failed")}
        </p>
      ) : null}
      {shown.map((tenant) => (
        <TenantCard key={tenant.id} tenant={tenant} />
      ))}
      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[20px] border border-line bg-surface px-5 py-8 text-center">
          {loading ? (
            <span role="status" className="flex items-center gap-2 text-[13px] text-subtle">
              <Spinner size="sm" decorative />
              {t("base.message.loading")}
            </span>
          ) : state ? (
            <>
              <b className="text-[15px] font-bold text-foreground">{t(k("cp.m.tenants.none_here"))}</b>
              <span className="text-[13px] text-subtle">{t(k("cp.m.tenants.other_filter"))}</span>
            </>
          ) : (
            <b className="text-[15px] font-bold text-foreground">{t("cp.message.no_tenants")}</b>
          )}
        </div>
      ) : null}
      {dialog}
    </>
  );
}

function TenantCard({ tenant }: { tenant: TenantSummary }) {
  const { t, locale } = useI18n();
  // A deletion outranks a suspension, as on the board; an active one is only
  // marked when the register does not know it.
  const badge = tenant.root ? (
    <Pill tone="teal" small>
      {t("cp.state.root")}
    </Pill>
  ) : tenant.deletion_scheduled_at ? (
    <Pill tone="red" small>
      {t("cp.state.deleting")}
    </Pill>
  ) : tenant.suspended_at ? (
    <Pill tone="amber" small>
      {t("cp.state.suspended")}
    </Pill>
  ) : !tenant.registration_number ? (
    <Pill tone="amber" small>
      {t(k("cp.m.tenants.no_reg"))}
    </Pill>
  ) : null;
  const facts = [tenant.registration_number, formatDay(tenant.created_at)].filter(Boolean);
  return (
    <article className="overflow-hidden rounded-[22px] border border-line bg-surface">
      <div className="flex flex-col gap-3.5 p-4">
        <div className="flex items-center gap-3">
          <span className="grid size-[52px] shrink-0 place-items-center rounded-full border border-accent/20 bg-accent-soft text-[17px] font-extrabold text-accent-subtle-foreground dark:border-accent/40">
            {initialsOf(tenant.name)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <b className="text-base font-extrabold break-words text-foreground">{tenant.name}</b>
            <span className="truncate font-mono text-xs font-semibold text-subtle">{tenant.slug}</span>
          </span>
          {badge}
        </div>
        <div className="grid grid-cols-3 overflow-hidden rounded-[14px] border border-line">
          <Cell value={String(tenant.user_count)} label={t(k("cp.m.tenants.members"))} />
          <Cell value={String(tenant.app_count)} label={t(k("cp.m.tenants.apps"))} />
          <Cell
            small
            value={relativeDate(tenant.last_activity_at ?? undefined, t("cp.message.never"), locale)}
            label={t(k("cp.m.tenants.last_active"))}
          />
        </div>
        {facts.length ? (
          <span className="flex flex-wrap gap-1.5 text-xs text-subtle">
            {facts.map((fact, index) => (
              <span key={fact} className="contents">
                {index ? <span aria-hidden>·</span> : null}
                <span>{fact}</span>
              </span>
            ))}
          </span>
        ) : null}
      </div>
      <Link
        href={`/cp/tenants/${tenant.id}`}
        className="flex h-[50px] items-center justify-center gap-1.5 border-t border-line text-sm font-bold text-accent-subtle-foreground [&>svg]:size-4"
      >
        {t(k("cp.m.tenants.open"))}
        <ChevronRight aria-hidden />
      </Link>
    </article>
  );
}

function Cell({ value, label, small }: { value: string; label: string; small?: boolean }) {
  return (
    <div className="flex min-w-0 flex-col justify-end gap-0.5 border-e border-line px-3 py-2.5 last:border-e-0">
      <b className={small ? "truncate text-[13px] font-extrabold text-foreground" : "text-[17px] font-extrabold text-foreground"}>
        {value}
      </b>
      <span className="truncate text-[11px] text-subtle">{label}</span>
    </div>
  );
}
