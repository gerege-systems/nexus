"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";
import { ChevronsDownUp, ChevronsUpDown, ListCollapse } from "lucide-react";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { GroupMode } from "@/shell/group-mode";

const OPTIONS: { mode: GroupMode; label: TranslationKey; hint: TranslationKey; icon: React.ReactNode }[] = [
  { mode: "open", label: "web.menu_mode.open", hint: "web.menu_mode.open_hint", icon: <ChevronsUpDown /> },
  { mode: "closed", label: "web.menu_mode.closed", hint: "web.menu_mode.closed_hint", icon: <ChevronsDownUp /> },
  { mode: "accordion", label: "web.menu_mode.accordion", hint: "web.menu_mode.accordion_hint", icon: <ListCollapse /> },
];

/**
 * The three ways the panel's groups open, as icon segments in the panel's
 * foot — the row the version used to take, level with the rail's foot (36px,
 * the same hairline). The words are the tooltip and the radios' names. Native
 * radios, so arrow keys move between them; choosing the current one again
 * lays the groups out afresh (open all / fold all). `fits`: the whole menu
 * fits open, so every group is open and there is nothing to choose.
 */
export function GroupModeSwitch({
  mode,
  onChange,
  fits,
  extra,
  lead,
}: {
  mode: GroupMode;
  onChange: (mode: GroupMode) => void;
  fits?: boolean;
  /** A fourth segment that is not a mode (the panel's fold), outside the fieldset so `fits` does not disable it. */
  extra?: React.ReactNode;
  /** A first segment that is not a mode either (the app rail's toggle). */
  lead?: React.ReactNode;
}) {
  const { t } = useI18n();
  const name = useId();
  const segments = (
    <fieldset disabled={fits} className="h-full min-w-0">
      <legend className="sr-only">{t("web.menu_mode.label")}</legend>
      <div className="grid h-full grid-cols-3 gap-0.5">
        {OPTIONS.map((option) => {
          const on = mode === option.mode && !fits;
          const segment = (
            <label className={cn("min-w-0", fits ? "cursor-default" : "cursor-pointer")}>
              <input
                type="radio"
                name={name}
                value={option.mode}
                checked={on}
                onChange={() => onChange(option.mode)}
                onClick={() => onChange(option.mode)}
                aria-describedby={`${name}-${option.mode}`}
                className="peer sr-only"
              />
              <span className="sr-only">{t(option.label)}</span>
              <span
                aria-hidden
                className={cn(
                  "flex h-full items-center justify-center rounded-[8px] [&_svg]:size-4",
                  "transition-colors duration-[var(--duration-fast)] peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  on ? "border border-line text-accent" : "text-subtle hover:bg-background-muted hover:text-foreground",
                )}
              >
                {option.icon}
              </span>
            </label>
          );
          return fits ? (
            <React.Fragment key={option.mode}>{segment}</React.Fragment>
          ) : (
            <Tooltip key={option.mode} label={t(option.label)} side="top">
              {segment}
            </Tooltip>
          );
        })}
      </div>
      <div className="sr-only">
        {OPTIONS.map((option) => (
          <span key={option.mode} id={`${name}-${option.mode}`}>
            {t(fits ? "web.menu_mode.fits" : option.hint)}
          </span>
        ))}
      </div>
    </fieldset>
  );
  return (
    <div className="flex h-9 gap-0.5 rounded-[10px] border border-line bg-background-subtle p-0.5">
      {lead && <div className="min-w-0 flex-1">{lead}</div>}
      <div className="min-w-0 flex-[3]">
        {fits ? (
          <Tooltip label={t("web.menu_mode.fits")} side="top">
            <div className="h-full">{segments}</div>
          </Tooltip>
        ) : (
          segments
        )}
      </div>
      {extra && <div className="min-w-0 flex-1">{extra}</div>}
    </div>
  );
}
