"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The operator console in three places (esign's console design, c1–c7, cm1), drawn in Nexus's own panels: the bar —
// the mark with «Удирдлага», the three places in one pill («Анхаарах» with the one count, «Байгууллага, хүн»,
// «Тохиргоо»), the one search, the operator's face (their account and «Гарах» in its menu); under it the place's
// three panels — its list on the left, the picked thing in the middle (the route's page), «Одоо» on the right (what a
// screen puts there with places/kit Now, else the place's own). No rail, no bell: «Анхаарах» is that. A phone: the
// list is the place's home, the places a bar at the foot (cm1).

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Building2, Search, Settings, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import { BOARD_SIDE } from "@/shared/board-side";
import { useBrand } from "@/shared/brand-context";
import { useI18n } from "@/shared/i18n";
import type { ConsoleTile, Operator } from "../api";
import { useAttention } from "./attention-data";
import { AttentionList } from "./attention-list";
import { AttentionContext, MenuContext } from "./context";
import { NowCard, k } from "./kit";
import { OrgsList } from "./orgs-list";
import { atRoot, placeOf, type Place } from "./places";
import { SearchBox } from "./search";
import { SettingsList, SettingsNow, UpdateTabs } from "./settings-list";
import { Who } from "./who";

const panel = "rounded-[var(--r-panel)] border border-line bg-surface";
const lgPanel = "lg:rounded-[var(--r-panel)] lg:border lg:border-line lg:bg-surface";

const PLACES: { id: Place; href: string; label: string; icon: ReactNode }[] = [
  { id: "attention", href: "/cp", label: "cp.x.attention", icon: <TriangleAlert /> },
  { id: "orgs", href: "/cp/tenants", label: "cp.x.orgs", icon: <Building2 /> },
  { id: "settings", href: "/cp/settings", label: "cp.x.settings", icon: <Settings /> },
];

function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span
      aria-label={String(n)}
      className="grid h-5 min-w-5 place-items-center rounded-full bg-[var(--c-yellow)] px-1.5 text-[length:var(--t-12)] leading-none font-extrabold text-[var(--c-ink)]"
    >
      {n}
    </span>
  );
}

export function PlaceFrame({
  operator,
  tiles,
  onSignOut,
  children,
}: {
  operator: Operator;
  tiles: ConsoleTile[];
  onSignOut: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const brand = useBrand();
  const path = usePathname() ?? "/cp";
  const at = useSearchParams().get("at");
  const attention = useAttention();
  const [searching, setSearching] = useState(false);
  const place = placeOf(path);
  const root = atRoot(path, at);
  const count = attention.open.length;
  const label = (p: (typeof PLACES)[number]) => t(k(p.label));
  const list =
    place === "attention" ? (
      <AttentionList title={t(k("cp.x.attention_title"))} />
    ) : place === "orgs" ? (
      <OrgsList title={t(k("cp.x.orgs"))} />
    ) : (
      <SettingsList title={t(k("cp.x.settings"))} />
    );
  const fallback =
    place === "settings" ? (
      <SettingsNow />
    ) : place === "attention" ? (
      <NowCard tone="calm" title={t(k("cp.x.nothing"))} text={t(k("cp.x.surfaces"))} />
    ) : null;

  return (
    <MenuContext.Provider value={tiles}>
      <AttentionContext.Provider value={attention}>
        <div data-modern-frame className="flex h-dvh flex-col overflow-hidden bg-[var(--c-ground)] text-foreground">
          <header className="flex h-[72px] shrink-0 items-center gap-3 px-4 pt-[env(safe-area-inset-top)] lg:px-5">
            <Link
              href="/cp"
              className="flex min-w-0 shrink items-center gap-2.5 rounded-[12px] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:w-[310px] lg:shrink-0"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
              <img src={brand.logoUrl} width={36} height={36} alt="" className="size-9 shrink-0 rounded-[10px] object-contain" />
              <b className="truncate text-[length:var(--t-20)] leading-none font-extrabold tracking-[-0.03em] text-primary">
                {brand.shortName}
              </b>
              <em className="hidden shrink-0 rounded-[8px] bg-foreground px-2 py-1 text-[length:var(--t-12)] font-extrabold text-background not-italic sm:inline">
                {t(k("cp.x.console"))}
              </em>
            </Link>
            <nav
              aria-label={t(k("cp.x.places"))}
              className="mx-auto hidden shrink-0 items-center gap-1 rounded-[16px] border border-line bg-surface p-1 shadow-xs md:flex"
            >
              {PLACES.map((p) => (
                <Link
                  key={p.id}
                  href={p.href}
                  data-place={p.id}
                  aria-current={place === p.id ? "page" : undefined}
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-[12px] px-3.5 text-[length:var(--t-14)] font-bold whitespace-nowrap outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-4",
                    place === p.id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
                  )}
                >
                  {p.icon}
                  {label(p)}
                  {p.id === "attention" ? <Count n={count} /> : null}
                </Link>
              ))}
            </nav>
            <span className="ms-auto flex shrink-0 items-center gap-2 md:ms-0 lg:w-[340px] lg:justify-end">
              <span className="hidden w-64 md:block xl:w-72">
                <SearchBox />
              </span>
              <button
                type="button"
                aria-label={t(k("cp.x.search"))}
                aria-expanded={searching}
                onClick={() => setSearching((v) => !v)}
                className="grid size-12 place-items-center rounded-full border border-line bg-surface text-foreground outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 md:hidden [&>svg]:size-[18px]"
              >
                <Search aria-hidden />
              </button>
              <Who operator={operator} onSignOut={onSignOut} />
            </span>
          </header>
          {searching ? (
            <div className="px-4 pb-3 md:hidden">
              <SearchBox autoFocus />
            </div>
          ) : null}
          <div className="flex min-h-0 flex-1 gap-5 lg:px-5 lg:pb-5">
            {/* Left: the place's list. A phone's home at the place's root; beside the middle from lg. */}
            <aside
              aria-label={t(k("cp.x.list"))}
              className={cn(
                "min-h-0 shrink-0 flex-col gap-2 overflow-y-auto p-4 lg:w-[310px]",
                root ? "flex w-full max-lg:pb-24 lg:w-[310px]" : "hidden lg:flex",
                lgPanel,
              )}
            >
              {list}
            </aside>
            {/* Middle: the picked thing, the route's own page. */}
            <main
              id="main"
              data-work-area
              className={cn(
                "@container relative min-h-0 min-w-0 flex-1 overflow-y-auto p-4 outline-none max-md:pb-24 sm:p-6",
                lgPanel,
                root && "max-lg:hidden",
              )}
            >
              <UpdateTabs />
              {children}
            </main>
            {/* Right: «Одоо» — what the middle puts here, else the place's own. */}
            <aside
              aria-label={t(k("cp.x.now"))}
              className={cn(panel, "hidden min-h-0 w-[340px] shrink-0 flex-col gap-3 overflow-y-auto p-4 lg:flex")}
            >
              <h2 className="m-0 px-1 text-[length:var(--t-20)] font-extrabold text-foreground">{t(k("cp.x.now"))}</h2>
              <div id={BOARD_SIDE} className="peer flex flex-1 flex-col empty:hidden" />
              <div className="flex flex-1 flex-col gap-3 peer-[:not(:empty)]:hidden">{fallback}</div>
            </aside>
          </div>
          {/* A phone's places: the three along the bottom, an icon over the name (cm1). */}
          <nav
            aria-label={t(k("cp.x.places"))}
            className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
          >
            {PLACES.map((p) => (
              <Link
                key={p.id}
                href={p.href}
                aria-current={place === p.id ? "page" : undefined}
                className={cn(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[length:var(--t-12)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-5",
                  place === p.id ? "font-extrabold text-primary" : "font-semibold text-foreground",
                )}
              >
                {p.icon}
                <span className="max-w-full truncate px-1">{label(p)}</span>
                {p.id === "attention" && count ? (
                  <span className="absolute top-1.5 left-1/2 ml-2.5">
                    <Count n={count} />
                  </span>
                ) : null}
              </Link>
            ))}
          </nav>
        </div>
      </AttentionContext.Provider>
    </MenuContext.Provider>
  );
}
