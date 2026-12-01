"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { Spinner } from "@/components/ui/spinner";

import { AppCard, type AppCardProps, type ViewMode } from "@/features/store/app-card";
import { useI18n } from "@/shared/i18n";

/** One card of the console's App Store; `actions` is drawn for the view in use. */
export type StoreCard = Omit<AppCardProps, "mode" | "actions"> & { id: string; actions: (mode: ViewMode) => React.ReactNode };

/** The console App Store's cards as a grid or a list — both tabs draw them the same way. */
export function StoreCards({ cards, view, loading }: { cards: StoreCard[]; view: ViewMode; loading: boolean }) {
  const { t } = useI18n();
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted" role="status">
        <Spinner size="md" decorative />
        {t("app_store.message.loading")}
      </div>
    );
  }
  if (cards.length === 0) return <div className="py-12 text-center text-muted text-sm">{t("cp.apps.empty")}</div>;
  const drawn = cards.map(({ id, actions, ...card }) => <AppCard key={id} mode={view} {...card} actions={actions(view)} />);
  return view === "list" ? (
    <div className="bg-surface border border-line rounded-lg divide-y divide-line">{drawn}</div>
  ) : (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">{drawn}</div>
  );
}
