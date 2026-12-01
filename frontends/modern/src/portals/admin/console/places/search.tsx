"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The console's one search, in the bar: organisations, and people for a role that may read them (support.act).
// A result opens in «Байгууллага, хүн»'s middle, beside its list.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Building2, Search, UserRound } from "lucide-react";

import { Input } from "@/components/ui/input";
import { useI18n } from "@/shared/i18n";
import { cp, type RosterPerson, type TenantSummary } from "../api";
import { useMay } from "../capabilities";
import { k } from "./kit";

export function SearchBox({ autoFocus }: { autoFocus?: boolean }) {
  const { t } = useI18n();
  const may = useMay();
  const people = may("support.act");
  const router = useRouter();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<{ orgs: TenantSummary[]; people: RosterPerson[] } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const needle = q.trim();
    if (needle.length < 2) {
      setFound(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      void Promise.all([
        cp.tenants(needle).then(
          (x) => x.tenants ?? [],
          () => [],
        ),
        people
          ? cp.roster(needle).then(
              (x) => x.people ?? [],
              () => [],
            )
          : Promise.resolve([] as RosterPerson[]),
      ]).then(([orgs, ps]) => live && setFound({ orgs: orgs.slice(0, 5), people: ps.slice(0, 5) }));
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [q, people]);
  useEffect(() => {
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setFound(null);
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, []);
  const go = (href: string) => {
    setQ("");
    setFound(null);
    router.push(href);
  };
  const hit = (key: string, href: string, icon: ReactNode, name: string, line: string) => (
    <button
      key={key}
      type="button"
      onClick={() => go(href)}
      className="flex min-h-12 w-full items-center gap-3 rounded-[var(--r-btn)] px-3 text-start outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
    >
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-[9px] bg-[var(--c-brand-soft)] text-primary [&>svg]:size-4"
      >
        {icon}
      </span>
      <span className="flex min-w-0 flex-col leading-tight">
        <b className="truncate text-[length:var(--t-14)] font-bold text-foreground">{name}</b>
        <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{line}</small>
      </span>
    </button>
  );
  const label = t(k(people ? "cp.x.search" : "cp.x.search_orgs"));
  return (
    <div ref={box} role="search" className="relative w-full">
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        prefix={<Search className="size-4" aria-hidden />}
        value={q}
        autoFocus={autoFocus}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          const first = found?.orgs[0] ? `/cp/tenants/${found.orgs[0].id}` : found?.people[0] ? `/cp/people/${found.people[0].id}` : "";
          if (e.key === "Enter" && first) go(first);
        }}
        className="rounded-full bg-surface"
      />
      {found ? (
        <div className="absolute inset-x-0 top-full z-50 mt-1.5 flex flex-col gap-0.5 rounded-[var(--r-card)] border border-line bg-popover p-1.5 shadow-md">
          {found.orgs.length + found.people.length === 0 ? (
            <p className="m-0 px-3 py-2 text-[length:var(--t-14)] text-muted-foreground">{t(k("cp.x.search_none"))}</p>
          ) : null}
          {found.orgs.map((o) => hit(o.id, `/cp/tenants/${o.id}`, <Building2 />, o.name, o.registration_number))}
          {found.people.map((p) => hit(p.id, `/cp/people/${p.id}`, <UserRound />, p.name || p.email, p.email))}
        </div>
      ) : null}
    </div>
  );
}
