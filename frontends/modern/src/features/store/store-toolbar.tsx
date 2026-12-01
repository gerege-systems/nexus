"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useEffect, useId } from "react";
import { LayoutGrid, Rows3 } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select";

import type { ViewMode } from "./app-card";

export interface StoreFilterOption {
  value: string;
  label: string;
}

export interface StoreToolbarProps {
  title: string;
  subtitle: string;
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder: string;
  filterOptions: StoreFilterOption[];
  filterValue: string;
  onFilterChange: (value: string) => void;
  /** Accessible name for the filter. Defaults to the chosen option's label. */
  filterLabel?: string;
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
  /** Where the chosen view is remembered — each store keeps its own. */
  viewStorageKey: string;
  viewGridLabel: string;
  viewListLabel: string;
}

/**
 * A store's header: title and subtitle, a search box, a category/kind filter,
 * and the grid/list toggle. Shared by the organisation's App Store and the
 * console's, so the two read as one product rather than two screens that
 * happen to agree.
 */
export function StoreToolbar({
  title,
  subtitle,
  search,
  onSearchChange,
  searchPlaceholder,
  filterOptions,
  filterValue,
  onFilterChange,
  filterLabel,
  view,
  onViewChange,
  viewStorageKey,
  viewGridLabel,
  viewListLabel,
}: StoreToolbarProps) {
  const filterId = useId();
  // Server and first client render must agree, so the stored preference is
  // applied in an effect rather than during initial state — the same rule the
  // sidebar follows for its collapsed groups.
  useEffect(() => {
    if (window.localStorage.getItem(viewStorageKey) === "list") onViewChange("list");
    // Only ever re-checked if the store itself changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewStorageKey]);

  const chooseView = (next: ViewMode) => {
    window.localStorage.setItem(viewStorageKey, next);
    onViewChange(next);
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-4">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Input
          type="search"
          label={searchPlaceholder}
          hideLabel
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          onClear={() => onSearchChange("")}
          className="w-64"
        />

        <Select value={filterValue} onValueChange={onFilterChange}>
          {/* Named after what it currently says, the way a native select is
              announced — there is no separate caption for this control. */}
          <SelectTrigger
            id={filterId}
            aria-label={filterLabel ?? filterOptions.find((option) => option.value === filterValue)?.label}
            className="w-44"
          />
          <SelectContent>
            {filterOptions.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Two buttons rather than a third dropdown entry: it is one choice
            with two answers, and the icons say which is which without being
            read. aria-pressed rather than a label change, so a screen reader
            hears the state instead of a button that renames itself. */}
        <div className="flex items-center gap-1 p-1 bg-surface-2 rounded-lg border border-line">
          {[
            { mode: "grid" as const, icon: <LayoutGrid />, label: viewGridLabel },
            { mode: "list" as const, icon: <Rows3 />, label: viewListLabel },
          ].map((option) => (
            <IconButton
              key={option.mode}
              size="sm"
              variant={view === option.mode ? "secondary" : "ghost"}
              onClick={() => chooseView(option.mode)}
              aria-pressed={view === option.mode}
              aria-label={option.label}
              title={option.label}
              icon={option.icon}
              className={view === option.mode ? "text-accent" : "text-muted"}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
