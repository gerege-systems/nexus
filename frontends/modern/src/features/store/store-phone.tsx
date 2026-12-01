"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// A store on a phone (the 2026-10 prototype's «Апп Дэлгүүр»): one card of
// rows — the app's tile, its name and sentence, and a pill saying whether it
// is installed. A row opens the app's own card in a bottom sheet, with every
// button the board's card has.

import React, { useState } from "react";
import { Boxes } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { MenuIcon } from "@/shell/icons";
import { useI18n } from "@/shared/i18n";
import { PhoneCard, PhoneEmpty, PhoneFilter, PhonePageHead, PhoneSearch, PhoneSheet, type PhoneOption } from "@/shared/phone-ui";
import { toneFor } from "@/shared/tones";
import type { StoreMessage } from "./store-screen";

/** What a phone row says about an app. */
export type StoreRow = { name: string; description: string; installed: boolean; enabled: boolean };

export function StorePhone<T extends { id: string; slug?: string }>({
  apps,
  shown,
  loading,
  message,
  onDismiss,
  empty,
  search,
  onSearch,
  categories,
  category,
  onCategory,
  row,
  icon,
  card,
  children,
}: {
  apps: T[];
  shown: T[];
  loading: boolean;
  message: StoreMessage | null;
  onDismiss: () => void;
  empty?: string;
  search: string;
  onSearch: (value: string) => void;
  categories: PhoneOption[];
  category: string;
  onCategory: (key: string) => void;
  row: (app: T) => StoreRow;
  icon: (app: T) => string;
  /** The board's card for the app, drawn in the sheet. */
  card: (app: T) => React.ReactNode;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  // By id, so the sheet shows the app as the list reads it again after an action.
  const [openID, setOpenID] = useState<string | null>(null);
  const open = apps.find((app) => app.id === openID);
  const alert = message ? (
    <Alert variant={message.type === "error" ? "danger" : "success"} live dismissible onDismiss={onDismiss}>
      {message.text}
    </Alert>
  ) : null;

  return (
    <>
      <PhonePageHead title={t("web.phone.store.title")} sub={t("web.phone.store.sub")} />
      {apps.length > 4 ? <PhoneSearch value={search} onChange={onSearch} placeholder={t("app_store.view.search_placeholder")} /> : null}
      {categories.length > 2 ? <PhoneFilter options={categories} value={category} onChange={onCategory} /> : null}
      {children}
      {open ? null : alert}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
          <Spinner size="md" decorative /> {t("app_store.message.loading")}
        </div>
      ) : shown.length === 0 ? (
        <PhoneEmpty icon={<Boxes />} title={!apps.length && empty ? empty : t("app_store.message.no_match")} dashed />
      ) : (
        <PhoneCard>
          {shown.map((app) => {
            const { name, description, installed, enabled } = row(app);
            const tone = toneFor(app.slug ?? app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => setOpenID(app.id)}
                className="flex min-h-[76px] w-full items-center gap-3 border-b border-line px-4 py-3 text-start text-foreground last:border-b-0"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-12 shrink-0 place-items-center rounded-[14px] bg-[var(--tone-soft)] text-[var(--tone-ink)]",
                    `tone-${tone}`,
                  )}
                >
                  <MenuIcon name={icon(app)} className="size-[22px]" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                  <b className="truncate text-[15px] font-bold">{name}</b>
                  {description ? <span className="line-clamp-2 text-xs text-subtle">{description}</span> : null}
                </span>
                <span
                  className={cn(
                    "grid h-9 min-w-[84px] shrink-0 place-items-center rounded-full px-3 text-[13px] font-bold",
                    !installed
                      ? "bg-accent-soft text-accent-subtle-foreground"
                      : enabled
                        ? "tone-teal bg-[var(--tone-soft)] text-[var(--tone-ink)]"
                        : "tone-amber bg-[var(--tone-soft)] text-[var(--tone-ink)]",
                  )}
                >
                  {!installed ? t("web.phone.store.get") : enabled ? t("web.phone.store.installed") : t("app_store.state.disabled")}
                </span>
              </button>
            );
          })}
        </PhoneCard>
      )}
      <PhoneSheet open={!!open} onOpenChange={(next) => !next && setOpenID(null)} title={open ? row(open).name : ""}>
        {alert}
        {open ? card(open) : null}
      </PhoneSheet>
    </>
  );
}
