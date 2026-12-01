"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// The platform's name at the left menu's foot: its mark, its name and the few words under it (BRAND_TAGLINE), a way
// to the workspace's home — on the organisation's panel (shell/layout) and the person's board menu
// (portals/me/board/side-menu).

import Link from "next/link";

import { cn } from "@gerege-systems/ui";
import { useBrand } from "@/shared/brand-context";
import { withOrgId } from "@/shared/org-path";
import { useAccess } from "@/shell/access";
import { isHome } from "@/shell/workspace-kind.mjs";

/** The app rail's switch, as the platform's mark (shell/layout): it opens the rail from the panel's foot, and from the rail's
 * foot, where it went when the rail opened, closes it. */
export type RailMark = { open: boolean; toggle: () => void; label: string };

export function BrandMark({ rail }: { rail: RailMark }) {
  const brand = useBrand();
  return (
    <button
      type="button"
      aria-label={rail.label}
      title={rail.label}
      aria-pressed={rail.open}
      onClick={rail.toggle}
      className="grid size-12 shrink-0 place-items-center rounded-[14px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime */}
      <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 rounded-[12px] object-contain" />
    </button>
  );
}

/**
 * `compact`: the mark alone, the name its label (a folded menu). `rail`: the whole of it is the app rail's switch, the mark
 * here while the rail is closed and in the rail's foot while it is open.
 */
export function BrandFoot({ className, compact, rail }: { className?: string; compact?: boolean; rail?: RailMark }) {
  const brand = useBrand();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind }) ? "/account/dashboard" : withOrgId(me?.tenant_slug, "/org/dashboard");
  // 64px, the size DocaryS gives its own (the owner, 2026-11-22); the app rail's foot and the folded panel's are as
  // tall (shell/shell-parts AppRail, shell/mini-panel), so their hairlines meet.
  const box = cn("flex h-16 min-w-0 items-center gap-2.5 border-t border-line", compact ? "justify-center" : "px-3.5", className);
  const link = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";
  const mark = (
    // eslint-disable-next-line @next/next/no-img-element -- the deployment's logo URL is configured at runtime
    <img src={brand.logoUrl} width={40} height={40} alt="" className="size-10 shrink-0 rounded-[12px] object-contain" />
  );
  const words = (
    <span className={cn("flex min-w-0 flex-col", compact && "sr-only")}>
      <b className="truncate text-[1.25rem] leading-[1.25] font-bold tracking-[-0.03em] text-accent">{brand.name}</b>
      {brand.tagline ? (
        // Each word's first letter in the brand's colour, as DocaryS marks «Document · Notary · Signature».
        <small className="truncate text-[0.6875rem] leading-[1.3] font-medium text-subtle">
          {brand.tagline.split(/(\s+)/).map((word, i) =>
            /\p{L}/u.test(word) ? (
              <span key={i}>
                <b className="font-bold text-accent">{word.slice(0, 1)}</b>
                {word.slice(1)}
              </span>
            ) : (
              word
            ),
          )}
        </small>
      ) : null}
    </span>
  );
  if (rail)
    // The mark and the name one switch (the owner, 2026-11-22); the rail's top mark leads home.
    return (
      <button
        type="button"
        aria-label={rail.label}
        title={rail.label}
        aria-pressed={rail.open}
        onClick={rail.toggle}
        className={cn(box, link, "w-full text-start")}
      >
        {rail.open ? null : mark}
        {words}
      </button>
    );
  return (
    <Link href={home} aria-label={brand.name} className={cn(box, link)}>
      {mark}
      {words}
    </Link>
  );
}

/** The organisation panel's foot: how its groups open (shell/layout's switch), the platform's name under it. */
export function PanelFoot({ children, rail, brand = true }: { children: React.ReactNode; rail?: RailMark; brand?: boolean }) {
  return (
    <div className="flex flex-col">
      <div className="h-9">{children}</div>
      {/* Not where the panel's head already carries the mark (a person's own space, shell/layout). */}
      {brand ? <BrandFoot className="-mx-2 mt-2 -mb-2" rail={rail} /> : null}
    </div>
  );
}
