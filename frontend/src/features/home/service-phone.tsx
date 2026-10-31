"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Үйлчилгээ» on a phone, as the 2026-10 mobile design draws it (./services):
// a white head with the view switch, the search beside a «Ангилал» button
// whose choices are a bottom sheet, and two-column tiles or rows with the star.

import { ChevronRight, LayoutGrid, List, ListFilter, Search } from "lucide-react";

import { cn } from "@gerege-systems/ui";
import { useI18n } from "@/shared/i18n";
import { PhoneSheet } from "@/shared/phone-ui";
import { toneFor } from "@/shared/tones";
import { MenuIcon } from "@/shell/icons";
import { PinButton, ServiceGlyph, TypePill, type Service } from "./service-parts";

export type Chip = { key: string; name: string; n: number; icon: string };

/** The head: title, the view switch, the search and the app filter. */
export function PhoneServicesHead({
  view,
  onView,
  query,
  onQuery,
  chosen,
  onChoose,
}: {
  view: "grid" | "list";
  onView: (view: "grid" | "list") => void;
  query: string;
  onQuery: (q: string) => void;
  /** The app chosen, or null for all. */
  chosen: Chip | null;
  onChoose: () => void;
}) {
  const { t } = useI18n();
  return (
    <header className="-mx-4 -mt-5 flex flex-col gap-3 border-b border-line bg-surface px-4 pt-3 pb-3">
      <div className="flex items-center gap-2.5">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-5">
          <LayoutGrid />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-px">
          <h1 className="m-0 text-[22px] font-extrabold tracking-[-0.02em] text-foreground">{t("web.services.title")}</h1>
          <span className="truncate text-xs text-muted">{t("web.services.sub")}</span>
        </span>
        <button
          type="button"
          onClick={() => onView(view === "grid" ? "list" : "grid")}
          aria-label={t(view === "grid" ? "web.services.view_list" : "web.services.view_grid")}
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted [&_svg]:size-[18px]"
        >
          {view === "grid" ? <List /> : <LayoutGrid />}
        </button>
      </div>
      <div className="flex gap-2">
        <label className="flex h-[46px] min-w-0 flex-1 items-center gap-2 rounded-[14px] border border-line bg-background-subtle ps-3 pe-1.5 text-muted">
          <Search className="size-[18px] shrink-0" aria-hidden />
          <span className="sr-only">{t("web.services.search")}</span>
          <input
            type="text"
            role="searchbox"
            value={query}
            onChange={(event) => onQuery(event.target.value)}
            placeholder={t("web.services.search")}
            className="min-w-0 flex-1 border-0 bg-transparent text-base text-foreground outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQuery("")}
              aria-label={t("web.services.clear")}
              className="size-[34px] rounded-full bg-background-muted font-bold text-muted"
            >
              ×
            </button>
          ) : null}
        </label>
        <button
          type="button"
          onClick={onChoose}
          aria-haspopup="dialog"
          className={cn(
            "flex h-[46px] max-w-[150px] shrink-0 items-center gap-1.5 rounded-[14px] border px-3 text-[13px] font-bold [&_svg]:size-[15px]",
            chosen ? "border-foreground bg-foreground text-background" : "border-line bg-surface text-foreground",
          )}
        >
          <ListFilter aria-hidden />
          <span className="truncate">{chosen ? chosen.name : t("web.services.filter")}</span>
        </button>
      </div>
    </header>
  );
}

/** The apps to filter by, a radio row each. */
export function PhoneAppSheet({
  open,
  onOpenChange,
  chips,
  chosen,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  chips: Chip[];
  chosen: string;
  onPick: (key: string) => void;
}) {
  const { t } = useI18n();
  return (
    <PhoneSheet open={open} onOpenChange={onOpenChange} title={t("web.services.filter")}>
      <div role="radiogroup" aria-label={t("web.services.filter")} className="flex flex-col gap-1">
        {chips.map((chip) => {
          const on = chosen === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(chip.key)}
              className={cn(
                "flex min-h-[54px] items-center gap-3 rounded-[14px] border px-3.5 text-start text-foreground",
                on ? "border-accent/30 bg-accent-soft" : "border-line bg-surface",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "grid size-8 place-items-center rounded-[10px] [&_svg]:size-[15px]",
                  chip.key === "all"
                    ? "bg-background-muted text-muted"
                    : `tone-${toneFor(chip.key)} bg-[var(--tone-soft)] text-[var(--tone-fg)]`,
                )}
              >
                {chip.key === "all" ? <LayoutGrid /> : <MenuIcon name={chip.icon || "layout-grid"} />}
              </span>
              <span className="flex-1 text-[15px] font-bold">{chip.name}</span>
              <span className="font-mono text-xs font-bold text-muted">{chip.n}</span>
              <span
                aria-hidden
                className={cn("grid size-[22px] place-items-center rounded-full border-2", on ? "border-accent" : "border-line-strong")}
              >
                <span className={cn("size-2.5 rounded-full", on && "bg-accent")} />
              </span>
            </button>
          );
        })}
      </div>
    </PhoneSheet>
  );
}

/** A service as one of two columns of tiles. */
export function PhoneTile({
  service,
  pinned,
  onPin,
  onOpen,
}: {
  service: Service;
  pinned: boolean;
  onPin: () => void;
  onOpen: () => void;
}) {
  return (
    <div className="relative flex">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[132px] w-full flex-col items-start gap-2.5 rounded-[20px] border border-line bg-surface p-3.5 text-start text-foreground"
      >
        <ServiceGlyph service={service} size="md" />
        <b className="pe-6 text-sm leading-[1.3] font-bold">{service.label}</b>
        <span className="mt-auto flex flex-wrap gap-1">
          <TypePill service={service} />
        </span>
      </button>
      <PinButton pinned={pinned} onToggle={onPin} className="absolute top-1.5 right-1.5" />
    </div>
  );
}

/** A service as a row: its name, a line of what it does, and the way in. */
export function PhoneRow({ service, pinned, onPin, onOpen }: { service: Service; pinned: boolean; onPin: () => void; onOpen: () => void }) {
  return (
    <div className="flex items-center border-b border-line last:border-b-0">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2.5 ps-3.5 text-start text-foreground"
      >
        <ServiceGlyph service={service} size="sm" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <b className="text-sm font-bold">{service.label}</b>
          {service.description ? <span className="truncate text-xs text-muted">{service.description}</span> : null}
        </span>
        <ChevronRight className="size-4 shrink-0 text-subtle" aria-hidden />
      </button>
      <PinButton pinned={pinned} onToggle={onPin} className="me-1 size-11" />
    </div>
  );
}
