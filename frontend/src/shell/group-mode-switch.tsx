"use client";

import React, { useId } from "react";
import { cn } from "@gerege-systems/ui";
import { ChevronsDownUp, ChevronsUpDown, ListCollapse } from "lucide-react";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { GroupMode } from "@/shell/group-mode";

/**
 * The three ways the panel's groups open, as one always-visible segmented
 * control. Native radios, so arrow keys move between them; choosing the
 * current one again lays the groups out afresh (open all / fold all).
 */
export function GroupModeSwitch({ mode, onChange }: { mode: GroupMode; onChange: (mode: GroupMode) => void }) {
  const { t } = useI18n();
  const name = useId();
  const options: { mode: GroupMode; label: TranslationKey; hint: TranslationKey; icon: React.ReactNode }[] = [
    { mode: "open", label: "web.menu_mode.open", hint: "web.menu_mode.open_hint", icon: <ChevronsUpDown /> },
    { mode: "closed", label: "web.menu_mode.closed", hint: "web.menu_mode.closed_hint", icon: <ChevronsDownUp /> },
    { mode: "accordion", label: "web.menu_mode.accordion", hint: "web.menu_mode.accordion_hint", icon: <ListCollapse /> },
  ];
  return (
    <fieldset className="mx-2 mt-1 mb-3 min-w-0">
      <legend className="org-faint mb-1.5 px-0.5 text-[11px] font-extrabold tracking-[0.08em] uppercase">{t("web.menu_mode.label")}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-[10px] border border-line bg-background-subtle p-1">
        {options.map((option) => {
          const on = mode === option.mode;
          return (
            <label key={option.mode} title={t(option.hint)} className="min-w-0 cursor-pointer">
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
              <span
                className={cn(
                  "flex min-w-0 flex-col items-center gap-0.5 rounded-[8px] px-1 py-1.5 text-[11px] font-semibold [&_svg]:size-4 [&_svg]:shrink-0",
                  "transition-colors duration-[var(--duration-fast)] peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  on ? "bg-background text-accent shadow-sm" : "text-subtle hover:text-foreground",
                )}
              >
                {option.icon}
                <span className="max-w-full truncate">{t(option.label)}</span>
              </span>
            </label>
          );
        })}
      </div>
      <div className="sr-only">
        {options.map((option) => (
          <span key={option.mode} id={`${name}-${option.mode}`}>
            {t(option.hint)}
          </span>
        ))}
      </div>
    </fieldset>
  );
}
