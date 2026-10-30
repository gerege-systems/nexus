"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

import React, { useState } from "react";
import Link from "next/link";
import { cn } from "@gerege-systems/ui";
import { ChevronRight, LayoutGrid } from "lucide-react";
import type { PersonApp } from "@/shell/api";
import { useI18n } from "@/shared/i18n";
import { PERSON_SCREENS, withScreens } from "@/shared/person-screens";
import { appear } from "@/shared/motion/appear";
import { HomeCardHead } from "@/features/home/cards";

/**
 * An app's catalogue icon, or the plain app mark when there is none or it does
 * not load — a publisher's URL can be wrong (the catalogue's /icons/*.png are
 * served by nobody), and a broken-image glyph says less than the mark does.
 */
export function PersonAppIcon({ src, className }: { src?: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    // eslint-disable-next-line @next/next/no-img-element -- a catalogue icon is a URL the publisher chose, on any host
    return <img src={src} alt="" onError={() => setFailed(true)} className={cn("shrink-0 bg-background-muted object-cover", className)} />;
  }
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center bg-[var(--tone-soft)] text-[var(--tone-fg)]", className)}>
      <LayoutGrid />
    </span>
  );
}

/**
 * «Миний аппууд» — the person's own apps, as tiles into their screens.
 *
 * Only an app that is installed and enabled for this person *and* has a
 * screen in this shell is listed; anything else would be a tile into a
 * coming-soon page or a 403. The list is the caller's — the home reads
 * GET /person/apps once, because it decides from the same answer whether the
 * wallet's cards are drawn at all. An empty list, or one that failed to
 * arrive, hides the section: an error box for an optional strip would be the
 * loudest thing on the page.
 */
export function PersonApps({
  apps: listed,
  className,
  action,
}: {
  apps: readonly PersonApp[] | null;
  className?: string;
  action?: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const apps = withScreens(listed);

  if (apps.length === 0) return null;

  return (
    <section className={cn("overflow-hidden rounded-3xl border border-line bg-surface", className)}>
      <HomeCardHead tone="violet" icon={<LayoutGrid />} title={t("profile.dashboard.apps")} count={apps.length} action={action} />
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3 p-5">
        {apps.map((app, i) => {
          const name = app.translations?.[locale]?.name || app.name;
          const anim = appear(i);
          return (
            <li key={app.id} className={anim.className} style={anim.style}>
              <Link
                href={PERSON_SCREENS[app.slug]}
                aria-label={t("profile.dashboard.apps_open", { name })}
                className="motion-press flex items-center gap-3 rounded-[18px] border border-line p-3 hover:border-[var(--tone-line)] hover:bg-background-subtle focus-visible:outline-2 focus-visible:outline-offset-2 tone-violet"
              >
                <PersonAppIcon src={app.icon_url} className="size-10 rounded-[12px] [&>svg]:size-5" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold text-foreground">{name}</span>
                  {app.translations?.[locale]?.description || app.description ? (
                    <span className="line-clamp-2 text-xs text-subtle">{app.translations?.[locale]?.description || app.description}</span>
                  ) : null}
                </span>
                <ChevronRight className="org-ghost size-4 shrink-0" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
