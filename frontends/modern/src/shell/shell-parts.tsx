"use client";

/**
 * The classic shell's parts, shared by the workspace (src/shell/layout.tsx)
 * and the operator console (src/portals/admin/console/Console.tsx): one rail, one menu
 * group, one menu row, so the two shells cannot drift apart.
 */

import React from "react";
import Link from "next/link";
import { ChevronDown, Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { SidebarItem } from "@/components/ui/sidebar";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

import { useI18n } from "@/shared/i18n";
import { toneFor } from "@/shared/tones";
import { useOptionalTheme } from "@/shell/theme";
import { withReturn } from "@/shared/return-to";

// Leaving this product is stated, not implied: an external destination gets a
// new tab, an icon that says so, and rel="noopener" — the page it opens is
// somebody else's and must not be handed a reference back to this window.
export function ExternalAnchor({
  href,
  className,
  children,
  ...rest
}: { href: string; className?: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
  // The platform's origin rides along so the app can offer the way back (src/shared/return-to).
  const out = typeof window === "undefined" ? href : withReturn(href, window.location.origin);
  return (
    <a href={out} target="_blank" rel="noopener noreferrer" className={className} {...rest}>
      {children}
    </a>
  );
}
export const BOXED = "org-box size-10 rounded-[12px] border border-line bg-surface text-muted hover:bg-background-muted";

export interface Tile {
  id: string;
  href: string;
  external: boolean;
  active: boolean;
  label: string;
  /** What fits under the tile; the full `label` is its tooltip. Empty means the label's first word («Баримт бичиг» → «Баримт»). */
  short?: string;
  icon: React.ReactNode;
  onClick?: () => void;
  /** A count over the icon's corner (shell/menu-badge). */
  badge?: React.ReactNode;
}

/** One app's tile: an icon, named by its tooltip and for assistive tech. */
export function RailTile({
  id,
  href,
  external,
  active,
  label,
  short,
  icon,
  onClick,
  className,
  labelled,
  badge,
}: Tile & { className?: string; labelled?: boolean }) {
  // Labelled on the rail: the icon in its box and the app's name under it,
  // the current one on a lighter box with the accent's bar at the rail's edge.
  const box = cn(
    "relative grid size-10 shrink-0 place-items-center rounded-[12px] [&_svg]:size-5 transition-colors duration-[var(--duration-fast)]",
    active ? "org-rail-on text-accent" : "org-rail-muted group-hover:bg-background-muted group-hover:text-foreground",
  );
  const body = labelled ? (
    <>
      {active && <span aria-hidden className="absolute top-1.5 left-0 h-7 w-[3px] rounded-r-full bg-accent" />}
      <span className={box}>
        {icon}
        {badge}
      </span>
      <span
        className={cn(
          "org-rail-label max-w-full truncate px-1 text-[11px] leading-tight",
          active ? "font-bold text-accent" : "org-rail-muted font-semibold",
        )}
      >
        {short || label.split(/\s+/)[0]}
      </span>
    </>
  ) : (
    <>
      {icon}
      {badge}
    </>
  );
  const classes = labelled
    ? cn(
        "group relative flex w-full flex-col items-center gap-1 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )
    : cn(
        "relative inline-flex size-10 shrink-0 items-center justify-center rounded-[12px] outline-none [&_svg]:size-5",
        "transition-colors duration-[var(--duration-fast)]",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        // Current = its tone's wash and colour, and aria-current for assistive tech.
        active ? "" : "text-subtle hover:bg-background-muted hover:text-foreground",
        // Each app in its own tone (src/shared/tones.ts), by what its id says it is.
        "tone-tile",
        `tone-${toneFor(id)}`,
        className,
      );
  return (
    <Tooltip label={label} side="right">
      {external ? (
        <ExternalAnchor href={href} aria-label={label} data-active={active || undefined} className={classes}>
          {body}
        </ExternalAnchor>
      ) : (
        <Link href={href} onClick={onClick} aria-label={label} aria-current={active ? "page" : undefined} className={classes}>
          {body}
        </Link>
      )}
    </Tooltip>
  );
}

/**
 * Division one of the shell: the rail, a labelled tile per app, and the store
 * after them — the one way to another app (a dashed "add an app" beside it led
 * to the same /apps and went). Settings are in the
 * panel, under each workspace's dashboard. The tiles scroll on their own when there are more than fit a short
 * laptop. `always` is the workarea, which has no drawer to fold the rail into.
 */
export function AppRail({
  tiles,
  label,
  always,
  brand,
  store,
  edge,
}: {
  tiles: Tile[];
  label: string;
  always?: boolean;
  brand?: React.ReactNode;
  store?: Tile;
  edge?: React.ReactNode;
}) {
  const apps = tiles.filter((tile) => tile.id !== "store");
  const theme = useOptionalTheme();
  const { t } = useI18n();
  const dark = theme?.resolvedMode === "dark";
  return (
    <nav
      aria-label={label}
      className={cn(
        "org-rail w-[76px] shrink-0 flex-col items-center gap-2.5 border-r",
        always ? "flex pt-2" : "hidden lg:flex",
        !brand && "pt-2",
        !(brand && theme) && "pb-3.5",
      )}
    >
      {/* The brand mark sits where the design system's dual shell puts it: the
        rail is the one piece of chrome that never scrolls away. Level with
        the top bar, on its hairline. */}
      {brand && <div className="org-rail-line mb-1 flex h-[68px] shrink-0 items-center justify-center self-stretch border-b">{brand}</div>}
      <div className="flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto py-0.5 [scrollbar-width:none]">
        {apps.map((tile) => (
          <RailTile key={tile.id} {...tile} labelled />
        ))}
        {store && <RailTile {...store} labelled />}
      </div>
      {/* Level with the panel's version row (SystemFooter), on the same hairline. */}
      {brand && theme && (
        <div className="org-rail-line flex h-16 shrink-0 items-center justify-center self-stretch border-t">
          {edge || (
            <IconButton
              size="sm"
              onClick={theme.toggleMode}
              aria-label={t("web.action.toggle_mode")}
              title={t("web.action.toggle_mode")}
              icon={dark ? <Sun /> : <Moon />}
            />
          )}
        </div>
      )}
    </nav>
  );
}

/** The rail turned sideways: the drawer's row of app tiles. */
export function ModuleStrip({ tiles, label }: { tiles: Tile[]; label: string }) {
  return (
    <nav aria-label={label} className="flex w-full items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      {tiles.map((tile) => (
        <RailTile
          key={tile.id}
          {...tile}
          className="before:inset-x-2 before:top-auto before:-bottom-1 before:h-0.5 before:w-auto before:rounded-t-full"
        />
      ))}
    </nav>
  );
}

export function NavLink({
  href,
  active,
  icon,
  label,
  onNavigate,
  badge,
}: {
  href: string;
  active: boolean;
  icon: React.ReactNode;
  label: string;
  onNavigate?: () => void;
  badge?: React.ReactNode;
}) {
  // The icon goes through the item's prop: with asChild the Link's own
  // children become the label, wrapped in an inline truncating span, so an
  // icon passed as a child breaks onto its own line.
  return (
    <SidebarItem asChild active={active} tooltip={label} icon={icon} trailing={badge}>
      <Link
        href={href}
        onClick={onNavigate}
        className={cn(
          "h-10! gap-2.5! rounded-[12px]! px-2! text-sm",
          // The icon in its own 28px box: white on the current row, grey on the rest.
          "[&>span:first-child]:size-7 [&>span:first-child]:justify-center [&>span:first-child]:rounded-[8px]",
          active
            ? "bg-accent-soft! font-bold text-accent-subtle-foreground! [&>span:first-child]:bg-surface [&>span:first-child]:text-accent"
            : "font-semibold text-muted [&>span:first-child]:bg-background-subtle [&>span:first-child]:text-subtle dark:[&>span:first-child]:bg-background-muted",
        )}
      >
        {label}
      </Link>
    </SidebarItem>
  );
}
export function MenuGroup({
  id,
  title,
  closed,
  onToggle,
  bare,
  children,
}: {
  id: string;
  title: string;
  closed: boolean;
  onToggle: (id: string) => void;
  /** Under a head that already names it (shell/layout's section head): its rows alone, no heading over them. */
  bare?: boolean;
  children: React.ReactNode;
}) {
  const bodyId = `menu-group-${id}`;
  if (bare) return <ul className="mb-1 flex flex-col gap-px">{children}</ul>;
  return (
    <section className="mb-1 not-first:pt-3">
      {/* Still a heading, so the panel keeps its outline for a screen reader;
        the button inside is what the heading names, which is the pairing
        aria-expanded/aria-controls expects. */}
      <h3 className="mb-0.5 px-2 pt-0.5">
        <button
          type="button"
          onClick={() => onToggle(id)}
          aria-expanded={!closed}
          aria-controls={bodyId}
          className={cn(
            "org-faint flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-[11px] font-extrabold tracking-[0.08em] uppercase outline-none",
            "transition-colors duration-[var(--duration-fast)] hover:bg-background-muted hover:text-foreground",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          )}
        >
          <span className="min-w-0 flex-1 truncate text-start">{title}</span>
          <ChevronDown className={cn("size-3.5 shrink-0 transition-transform duration-200", !closed && "rotate-180")} aria-hidden />
        </button>
      </h3>
      {/* inert and not just hidden by overflow: a link folded away is still a
        link, and without this Tab would walk into a group the operator can
        see is shut and land focus somewhere off-screen. A 1fr → 0fr grid row
        rather than an animated height: the list is of unknown length and a
        height transition needs a number to travel to. */}
      <div
        id={bodyId}
        data-collapsed={closed}
        inert={closed}
        className="grid [grid-template-rows:1fr] transition-[grid-template-rows] duration-200 ease-out data-[collapsed=true]:[grid-template-rows:0fr] motion-reduce:transition-none"
      >
        <ul className="flex min-h-0 flex-col gap-px overflow-hidden">{children}</ul>
      </div>
    </section>
  );
}
