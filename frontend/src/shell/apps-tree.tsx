"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cn } from "@gerege-systems/ui";

type App = { id: string; name: string; icon: React.ReactNode };

/**
 * The panel without the app rail: every app a row of its own under «Аппууд».
 * A row does not open in place: the panel moves on to the app's own menu
 * (AppPanelHead leads back), as a phone's list does.
 */
export function AppsTree({
  apps,
  activeId,
  label,
  onOpen,
  add,
}: {
  apps: App[];
  activeId?: string;
  label: string;
  onOpen: (id: string) => void;
  /** The App Store, as the list's last row: where another app comes from. */
  add?: { href: string; label: string };
}) {
  if (apps.length === 0 && !add) return null;
  const row = "flex h-10 w-full items-center gap-2.5 rounded-[10px] px-2.5 text-sm font-semibold outline-none";
  const ring = "transition-colors duration-[var(--duration-fast)] focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <section className="mb-1 px-2 pt-3">
      <h3 className="org-faint px-2 pb-1 text-[11px] font-extrabold tracking-[0.08em] uppercase">{label}</h3>
      {apps.map((app) => (
        <button
          key={app.id}
          type="button"
          onClick={() => onOpen(app.id)}
          className={cn(
            row,
            ring,
            "[&>svg:first-child]:size-[18px]",
            app.id === activeId ? "bg-background-muted text-foreground" : "text-muted hover:bg-background-muted hover:text-foreground",
          )}
        >
          {app.icon}
          <span className="min-w-0 flex-1 truncate text-start">{app.name}</span>
          <ChevronRight aria-hidden className="size-4 shrink-0" />
        </button>
      ))}
      {add && (
        <Link href={add.href} className={cn(row, ring, "text-muted hover:bg-background-muted hover:text-foreground")}>
          <span
            aria-hidden
            className="grid size-[22px] place-items-center rounded-[6px] border border-dashed border-line-strong [&_svg]:size-3.5"
          >
            <Plus />
          </span>
          {add.label}
        </Link>
      )}
    </section>
  );
}

/** The app's own menu in the panel: its name over it, and the way back to the list of apps. */
export function AppPanelHead({ app, back, onBack }: { app: App; back: string; onBack: () => void }) {
  return (
    <div className="mb-1 px-2 pt-1">
      <button
        type="button"
        onClick={onBack}
        aria-label={back}
        className="flex h-10 w-full items-center gap-2 rounded-[10px] px-2 text-sm font-bold text-foreground outline-none hover:bg-background-muted focus-visible:ring-2 focus-visible:ring-ring [&>svg]:size-[18px]"
      >
        <ChevronLeft aria-hidden className="text-subtle" />
        {app.icon}
        <span className="min-w-0 flex-1 truncate text-start">{app.name}</span>
      </button>
    </div>
  );
}
