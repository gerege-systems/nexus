"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Байгууллага, хүн»'s left panel (c3, c7): the segment «Байгууллага · Хүн» over the list; a row picked opens in the
// middle beside it (/cp/tenants/<id>, /cp/people/<id>) — the list stays, so there is no «back». On a computer the
// first row opens by itself; on a phone the list is the place's home. «+ Шинэ байгууллага» at its foot, for a role
// that may open one. The one search is the bar's; the list has none of its own.

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Building2, Plus, UserRound } from "lucide-react";

import { cn } from "@/lib/utils";
import { useWide } from "@/shared/board-side";
import { useI18n } from "@/shared/i18n";
import { cp, type RosterPerson, type TenantSummary } from "../api";
import { useMay } from "../capabilities";
import { NewTenantDialog } from "../new-tenant-dialog";
import { Row, before, k, type Tone } from "./kit";

/** Sent when the middle changed what the list shows. */
export const LIST_CHANGED = "cp-list-changed";
export const listChanged = () => window.dispatchEvent(new Event(LIST_CHANGED));

type Item = { id: string; href: string; name: string; line: string; tone: Tone };

/** An organisation's state, as its dot and its line say it. */
export function tenantTone(x: Pick<TenantSummary, "deletion_scheduled_at" | "suspended_at" | "maintenance_at">): Tone {
  return x.deletion_scheduled_at ? "n" : x.suspended_at ? "r" : x.maintenance_at ? "y" : "g";
}

export function OrgsList({ title }: { title: string }) {
  const { t } = useI18n();
  const may = useMay();
  const router = useRouter();
  const wide = useWide();
  const path = usePathname() ?? "";
  const people = path.startsWith("/cp/people");
  const current = path.split("/")[3] ?? "";
  const [items, setItems] = useState<Item[] | null>(null);
  const [round, setRound] = useState(0);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let live = true;
    setItems(null);
    const read: Promise<Item[]> = people
      ? cp.roster().then((r) =>
          (r.people ?? []).map((p: RosterPerson): Item => ({
            id: p.id,
            href: `/cp/people/${p.id}`,
            name: p.name || p.email,
            line: [t(k("cp.x.orgs_n"), { n: String(p.organisations) }), p.last_seen_at ? before(t, p.last_seen_at) : ""]
              .filter(Boolean)
              .join(" · "),
            tone: p.locked_until ? "r" : p.verified ? "g" : "y",
          })),
        )
      : cp.tenants("").then((r) =>
          (r.tenants ?? []).map((x): Item => ({
            id: x.id,
            href: `/cp/tenants/${x.id}`,
            name: x.name,
            line: `${t(k("cp.x.people_n"), { n: String(x.user_count) })} · ${t(
              k(x.deletion_scheduled_at ? "cp.state.deleting" : x.suspended_at ? "cp.state.suspended" : "cp.state.active"),
            )}`,
            tone: tenantTone(x),
          })),
        );
    read.then(
      (list) => live && setItems(list),
      () => live && setItems([]),
    );
    return () => {
      live = false;
    };
  }, [people, round, t]);

  // A change in the middle (suspended, renamed) reads the list again.
  useEffect(() => {
    const again = () => setRound((n) => n + 1);
    window.addEventListener(LIST_CHANGED, again);
    return () => window.removeEventListener(LIST_CHANGED, again);
  }, []);

  // A computer always shows one beside the list: the first, when none is picked.
  useEffect(() => {
    if (wide && !current && items?.[0]) router.replace(items[0].href, { scroll: false });
  }, [wide, current, items, router]);

  const seg = (on: boolean) =>
    cn(
      "flex h-10 flex-1 items-center justify-center rounded-[9px] px-4 text-[length:var(--t-14)] whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
      on ? "bg-surface font-extrabold text-foreground shadow-sm" : "font-semibold text-muted-foreground hover:text-foreground",
    );
  return (
    <>
      <h2 className="m-0 px-1 pb-2 text-[length:var(--t-20)] font-extrabold text-foreground">{title}</h2>
      {may("support.act") ? (
        <nav aria-label={title} className="mb-3 flex gap-1 rounded-[12px] bg-muted p-1">
          <Link href="/cp/tenants" aria-current={!people ? "page" : undefined} className={seg(!people)}>
            {t(k("cp.x.seg_orgs"))}
          </Link>
          <Link href="/cp/people" aria-current={people ? "page" : undefined} className={seg(people)}>
            {t(k("cp.x.seg_people"))}
          </Link>
        </nav>
      ) : null}
      <div className="flex flex-col gap-2">
        {items === null ? <p className="m-0 px-1 text-[length:var(--t-14)] text-muted-foreground">{t("base.message.loading")}</p> : null}
        {items?.length === 0 ? (
          <p className="m-0 px-1 text-[length:var(--t-14)] text-muted-foreground">
            {t(k(people ? "cp.x.no_people" : "cp.message.no_tenants"))}
          </p>
        ) : null}
        {items?.map((i) => (
          <Row
            key={i.id}
            href={i.href}
            on={i.id === current}
            icon={people ? <UserRound /> : <Building2 />}
            name={i.name}
            line={i.line}
            tone={i.tone}
          />
        ))}
      </div>
      {!people && may("tenant.create") ? (
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="mt-auto flex min-h-12 items-center justify-center gap-2 rounded-[var(--r-card)] border border-dashed border-primary text-[length:var(--t-14)] font-extrabold text-primary outline-none hover:bg-[var(--c-brand-soft)] focus-visible:ring-[3px] focus-visible:ring-ring/50 max-lg:mt-4"
        >
          <Plus aria-hidden className="size-4" />
          {t(k("cp.action.new_tenant"))}
        </button>
      ) : null}
      {creating ? (
        <NewTenantDialog
          onClose={() => setCreating(false)}
          onCreated={() => {
            setCreating(false);
            setRound((n) => n + 1);
          }}
        />
      ) : null}
    </>
  );
}
