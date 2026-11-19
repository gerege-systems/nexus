"use client";

import { cn } from "@gerege-systems/ui";
import { useSystemHealth } from "@/shell/system-status";

/**
 * What is open and its version, as faint text in the work area's bottom-right
 * corner, over the page's canvas (main is opaque, so it paints after it) but
 * faint and transparent to the pointer, so it reads as background and never
 * takes a click; off below lg where the tab bar takes the bottom. The dot keeps
 * the platform's health (/health), as the panel's version row did.
 */
export function WorkAreaMark({ name, version }: { name: string; version?: string }) {
  const health = useSystemHealth();
  const shown = version === undefined ? health?.version : version;
  return (
    <div className="pointer-events-none absolute right-8 bottom-6 flex select-none flex-col items-end gap-0.5 text-end max-lg:hidden">
      <span className="text-2xl font-extrabold tracking-tight text-foreground opacity-[0.12]">{name}</span>
      <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-subtle opacity-60">
        <i
          aria-hidden
          className={cn("size-[7px] shrink-0 rounded-full", health && !health.ok ? "bg-warning-solid" : "tone-teal bg-[var(--tone-fg)]")}
        />
        {shown ? `v${shown}` : name}
      </span>
    </div>
  );
}
