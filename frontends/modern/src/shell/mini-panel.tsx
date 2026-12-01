"use client";

import React from "react";
import Link from "next/link";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { httpUrl } from "@/shared/external-url";
import { BrandFoot } from "@/shell/brand-foot";
import { MenuIcon } from "@/shell/icons";
import { ExternalAnchor } from "@/shell/shell-parts";

/**
 * The panel folded to its icons (the design's «Цэс (хураасан)»): the
 * organisation's initials where the card was, each entry a 44px icon with its
 * name in a tooltip, a hairline between groups, the current one on the accent.
 */
type Entry = { id: string; label: string; icon?: string; path?: string; external_url?: string };
type MiniPanelProps = {
  /** The panel's groups and the current page (layout's menuTree). */
  tree: { here: string; groups: { root: Entry; items: Entry[] }[] };
  label: string;
  mark: React.ReactNode;
  foot: React.ReactNode;
};
export function MiniPanel({ tree: { here, groups }, mark, label, foot }: MiniPanelProps) {
  return (
    <nav
      aria-label={label}
      className="hidden w-[72px] shrink-0 flex-col items-center border-r border-line lg:flex"
      style={{ background: "var(--shell-side, var(--card))" }}
    >
      {/* The open panel's head as folded: the same band in the header's colour (app/shell-head.css data-mini-head). */}
      <div data-mini-head className="flex h-[68px] shrink-0 items-center justify-center self-stretch border-b border-line">
        {mark}
      </div>
      <div className="flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto py-3 [scrollbar-width:none]">
        {groups.map(({ root, items }, index) => (
          <React.Fragment key={root.id}>
            {index > 0 && <span aria-hidden className="my-1.5 h-px w-6 shrink-0 bg-line" />}
            {items.map((item) => {
              const active = !!item.path && item.path === here;
              const classes = cn(
                "grid size-11 shrink-0 place-items-center rounded-[12px] border outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-5",
                active
                  ? "border-accent-border bg-accent-soft text-accent dark:border-accent/40"
                  : "border-transparent text-subtle hover:bg-background-muted hover:text-foreground",
              );
              return (
                <Tooltip key={item.id} label={item.label} side="right">
                  {item.path ? (
                    <Link href={item.path} aria-label={item.label} aria-current={active ? "page" : undefined} className={classes}>
                      <MenuIcon name={item.icon} />
                    </Link>
                  ) : (
                    <ExternalAnchor href={httpUrl(item.external_url)!} aria-label={item.label} className={classes}>
                      <MenuIcon name={item.icon} />
                    </ExternalAnchor>
                  )}
                </Tooltip>
              );
            })}
          </React.Fragment>
        ))}
      </div>
      {/* The open panel's foot as folded (shell/brand-foot PanelFoot): the fold button, the platform's mark under it. */}
      <div className="flex h-12 shrink-0 items-center justify-center self-stretch border-t border-line">{foot}</div>
      <BrandFoot compact className="self-stretch" />
    </nav>
  );
}
