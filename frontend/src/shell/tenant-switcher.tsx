"use client";

import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, cn } from "@gerege-systems/ui";

import { useI18n } from "@/shared/i18n";
import { TenantChoices, useTenants } from "@/shell/tenant-choices";

/**
 * Which organisation this is, and the menu that changes it. `panel` fills the
 * sidebar's header (the design system's dual shell keeps the workspace there,
 * level with the top bar); `bar` is the compact trigger the top bar shows
 * below lg, where the panel is off screen.
 */
export function TenantSwitcher({
  current,
  currentName,
  variant = "bar",
  sub,
  children,
}: {
  current?: string;
  currentName: string;
  variant?: "panel" | "bar" | "mark";
  sub?: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { tenants, activeIDs, switching, failed, switchTo, toggleActive } = useTenants(open);
  const label = `${currentName} — ${t("web.action.switch_tenant")}`;
  const panel = variant === "panel",
    mark = variant === "mark";
  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title={label}
          data-brand={mark ? "" : undefined}
          className={cn(
            "flex min-w-0 items-center gap-2 rounded-md text-start outline-none",
            panel
              ? "w-full gap-2.5 rounded-[14px] border border-[#c9d6ff] bg-accent-soft p-1.5 hover:bg-accent-soft! dark:border-accent/40"
              : mark
                ? "size-11 justify-center rounded-[12px]"
                : "h-11 px-1.5",
            "transition-colors duration-[var(--duration-fast)] hover:bg-background-muted data-[state=open]:bg-background-muted",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          )}
        >
          {children}
          {panel ? (
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <b className="truncate text-sm leading-[1.2] text-foreground">{currentName}</b>
              {sub && (
                <span className="flex min-w-0 items-center gap-1.5 text-xs text-subtle">
                  {/* The role as a badge, then the rest of the line. */}
                  <span className="shrink-0 rounded-[5px] bg-surface px-1.5 py-px text-[11px] font-bold text-accent-subtle-foreground">
                    {sub.split(" · ")[0]}
                  </span>
                  <span className="truncate">{sub.split(" · ").slice(1).join(" · ")}</span>
                </span>
              )}
            </span>
          ) : (
            !mark && <span className="hidden max-w-56 truncate text-sm font-semibold text-foreground md:block">{currentName}</span>
          )}
          {panel ? (
            <span
              aria-hidden
              className="grid size-7 shrink-0 place-items-center rounded-[8px] border border-[#c9d6ff] bg-surface dark:border-line"
            >
              <ChevronsUpDown className="size-3.5 text-foreground-subtle" />
            </span>
          ) : (
            !mark && <ChevronsUpDown className="hidden size-4 shrink-0 text-foreground-subtle md:block" aria-hidden />
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="flex w-80 flex-col gap-1 rounded-[22px] border-[#e3e8f2] p-2 dark:border-line">
        <TenantChoices
          current={current}
          tenants={tenants}
          activeIDs={activeIDs}
          switching={switching}
          failed={failed}
          onChoose={(id) => void switchTo(id)}
          onStay={() => setOpen(false)}
          onToggleActive={(id) => void toggleActive(id, current || "")}
        />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
