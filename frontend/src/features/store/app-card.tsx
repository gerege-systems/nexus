"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React from "react";
import { Card } from "@gerege-systems/ui";
import { MenuIcon } from "@/shell/icons";

/**
 * One row of a store: the organisation's App Store and the console's App
 * Store share this card, so an operator who has used one already knows the
 * other. Grid draws a tile; list draws a row — both take the same content,
 * laid out around the same icon, chips, name, and actions.
 */
export type ViewMode = "grid" | "list";

export interface AppCardProps {
  /** A lucide icon name, drawn via `MenuIcon`. */
  icon?: string;
  /** The version chip — usually `v{x.y.z}`, or an upgrade arrow. */
  version?: React.ReactNode;
  /** State badge(s): installed, disabled, an update waiting, and so on. */
  state?: React.ReactNode;
  name: React.ReactNode;
  /** Shown only in list mode, beside the category — e.g. a "private" chip. */
  listBadge?: React.ReactNode;
  category?: React.ReactNode;
  description?: React.ReactNode;
  /** An optional line under the description, such as a release note. */
  note?: React.ReactNode;
  /**
   * The "Шаардлага:" box. Pass the label plus content — the wrapper around it
   * is mode-dependent, so the card supplies that, not the caller.
   */
  requirements?: React.ReactNode;
  actions?: React.ReactNode;
  mode: ViewMode;
}

export function AppCard({
  icon,
  version,
  state,
  name,
  listBadge,
  category,
  description,
  note,
  requirements,
  actions,
  mode,
}: AppCardProps) {
  const chips = (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {version}
      {state}
    </div>
  );

  if (mode === "list") {
    return (
      <div className="p-4 flex flex-wrap items-center gap-4">
        <div className="p-2 bg-surface-2 rounded-lg border border-line shrink-0">
          <MenuIcon name={icon} className="w-8 h-8 text-accent" />
        </div>
        {/* min-w-0 so the description truncates instead of pushing the
            buttons off the end of the row. */}
        <div className="flex-1 min-w-56">
          <div className="flex items-baseline gap-2">
            <h2 className="font-semibold text-foreground">{name}</h2>
            <span className="text-xs font-medium text-accent">{category}</span>
            {listBadge}
          </div>
          <p className="text-sm text-muted truncate">{description}</p>
          {note}
          {requirements && <p className="text-xs text-muted mt-0.5">{requirements}</p>}
        </div>
        {chips}
        <div className="flex items-center justify-end gap-2 shrink-0">{actions}</div>
      </div>
    );
  }

  return (
    <Card padding="none" className="p-5 flex flex-col justify-between hover:border-line-strong">
      <div>
        <div className="flex items-start justify-between mb-3">
          <div className="p-2.5 bg-surface-2 rounded-lg border border-line">
            <MenuIcon name={icon} className="w-8 h-8 text-accent" />
          </div>
          {chips}
        </div>

        <h2 className="text-lg font-semibold text-foreground">{name}</h2>
        <p className="text-xs font-medium text-accent mb-2">{category}</p>
        <p className="text-sm text-muted line-clamp-2">{description}</p>
        {note}
        <div className="mb-4" />

        {requirements && (
          <div className="mb-4 text-xs text-muted bg-surface-2 p-2.5 rounded-lg border border-line">
            {requirements}
          </div>
        )}
      </div>

      <div className="pt-3 border-t border-line flex items-center justify-end gap-2">{actions}</div>
    </Card>
  );
}
