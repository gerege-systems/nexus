"use client";

import React, { useId } from "react";
import { cn } from "@gerege-systems/ui";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import type { GroupMode } from "@/shell/group-mode";

const OPTIONS: { mode: GroupMode; label: TranslationKey; hint: TranslationKey }[] = [
  { mode: "open", label: "web.menu_mode.open", hint: "web.menu_mode.open_hint" },
  { mode: "closed", label: "web.menu_mode.closed", hint: "web.menu_mode.closed_hint" },
  { mode: "accordion", label: "web.menu_mode.accordion", hint: "web.menu_mode.accordion_hint" },
];

/**
 * The three ways the panel's groups open, as one segmented control in the
 * panel's foot — the row the version used to take, level with the rail's foot
 * (36px, the same hairline). Native radios, so arrow keys move between them;
 * choosing the current one again lays the groups out afresh (open all / fold all).
 */
export function GroupModeSwitch({ mode, onChange }: { mode: GroupMode; onChange: (mode: GroupMode) => void }) {
  const { t } = useI18n();
  const name = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{t("web.menu_mode.label")}</legend>
      <div className="grid h-9 grid-cols-3 gap-0.5 rounded-[10px] border border-line bg-background-subtle p-0.5">
        {OPTIONS.map((option) => {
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
                  "flex h-full min-w-0 items-center justify-center rounded-[8px] px-1 text-[11px] font-semibold",
                  "transition-colors duration-[var(--duration-fast)] peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                  on ? "bg-accent text-on-accent shadow-sm" : "text-subtle hover:bg-background-muted hover:text-foreground",
                )}
              >
                <span className="max-w-full truncate">{t(option.label)}</span>
              </span>
            </label>
          );
        })}
      </div>
      <div className="sr-only">
        {OPTIONS.map((option) => (
          <span key={option.mode} id={`${name}-${option.mode}`}>
            {t(option.hint)}
          </span>
        ))}
      </div>
    </fieldset>
  );
}
