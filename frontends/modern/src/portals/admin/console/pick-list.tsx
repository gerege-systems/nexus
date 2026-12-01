"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The list beside a picked organisation or person (docs/FRONTEND_MODERN.md, «Drill-down байхгүй»): the console's
// detail screens open in the middle with their list still on the left, so there is no «back» — the next one is a
// press away. Each row a card (esign's c3): the icon on a soft tile, the name, one line under it, a state dot.

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { cp, type RosterPerson, type TenantSummary } from "@/portals/admin/console/api";
import { useI18n } from "@/shared/i18n";

type Row = { id: string; href: string; name: string; sub: string; dot: "ok" | "warn" | "bad" | "off" };

const DOT = { ok: "bg-success-solid", warn: "bg-[var(--c-yellow)]", bad: "bg-danger-solid", off: "bg-muted-foreground/40" };

function PickList({ title, icon, rows, current }: { title: string; icon: React.ReactNode; rows: Row[] | null; current: string }) {
  return (
    <nav aria-label={title} className="hidden min-w-0 flex-col gap-2 lg:flex">
      <h2 className="m-0 px-1 text-[length:var(--t-16)] font-extrabold text-foreground">{title}</h2>
      {(rows ?? []).map((r) => (
        <Link
          key={r.id}
          href={r.href}
          aria-current={r.id === current ? "page" : undefined}
          className={cn(
            "flex min-h-[60px] items-center gap-3 rounded-[var(--r-card)] border bg-surface px-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
            r.id === current ? "border-2 border-foreground px-[11px]" : "border-line hover:bg-muted/60",
          )}
        >
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-muted [&>svg]:size-4">
            {icon}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <b className="truncate text-[length:var(--t-14)] font-bold text-foreground">{r.name}</b>
            <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{r.sub}</small>
          </span>
          <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", DOT[r.dot])} />
        </Link>
      ))}
    </nav>
  );
}

/** The organisations, beside the one picked (app/cp/tenants/[id]/layout). */
export function TenantPickList({ current }: { current: string }) {
  const { t } = useI18n();
  const [tenants, setTenants] = useState<TenantSummary[] | null>(null);
  useEffect(() => {
    cp.tenants("").then(
      (r) => setTenants(r.tenants),
      () => setTenants([]),
    );
  }, []);
  const rows = tenants?.map((x): Row => {
    const state = x.deletion_scheduled_at ? "deleting" : x.suspended_at ? "suspended" : x.root ? "root" : "active";
    return {
      id: x.id,
      href: `/cp/tenants/${x.id}`,
      name: x.name,
      sub: `${x.user_count} ${t("cp.field.users").toLowerCase()} · ${t(`cp.state.${state}`)}`,
      dot: state === "deleting" ? "off" : state === "suspended" ? "bad" : "ok",
    };
  });
  return <PickList title={t("cp.section.tenants")} icon={<Building2 />} rows={rows ?? null} current={current} />;
}

/** The people, beside the one picked (app/cp/people/[id]/layout). */
export function PersonPickList({ current }: { current: string }) {
  const { t } = useI18n();
  const [people, setPeople] = useState<RosterPerson[] | null>(null);
  useEffect(() => {
    cp.roster().then(
      (r) => setPeople(r.people),
      () => setPeople([]),
    );
  }, []);
  const rows = people?.map((p): Row => ({
    id: p.id,
    href: `/cp/people/${p.id}`,
    name: p.name || p.email,
    sub: p.email,
    dot: p.locked_until ? "bad" : p.verified ? "ok" : "warn",
  }));
  return <PickList title={t("cp.section.people")} icon={<UserRound />} rows={rows ?? null} current={current} />;
}
