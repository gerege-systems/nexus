"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// An app's screen in one of the platform's places (backend MenuDefinition.Place):
// the Inbox's and the Outbox's tab named for the app. A package's screen is
// mounted in place (shared/package-screen); any other app's — no package behind
// the address — is a link to its own page.

import Link from "next/link";
import { ChevronRight } from "lucide-react";

import { httpUrl } from "@/shared/external-url";
import { PackageScreen } from "@/shared/package-screen";
import { MenuIcon } from "@/shell/icons";
import type { api } from "@/shell/api";

export type MenuEntry = Awaited<ReturnType<typeof api.getMenus>>[number];

/** The entries the installed apps put in `place`, as tabs: keyed by entry, named for the app. */
export function placeTabs(menus: MenuEntry[], place: "inbox" | "outbox") {
  return menus
    .filter((m) => m.place === place && (m.path || httpUrl(m.external_url)))
    .sort((a, b) => a.order - b.order)
    .map((entry) => ({ key: `app:${entry.id}`, label: entry.app_name || entry.label, entry }));
}

export function AppPlace({ entry }: { entry: MenuEntry }) {
  const match = entry.path?.match(/^\/apps\/([^/?]+)(.*)$/);
  const link = <PlaceLink entry={entry} />;
  return match ? <PackageScreen key={entry.id} slug={match[1]} sub={match[2] || "/"} missing={link} /> : link;
}

function PlaceLink({ entry }: { entry: MenuEntry }) {
  const row = "flex items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4 text-sm font-semibold text-foreground";
  const body = (
    <>
      <span aria-hidden className="grid size-9 place-items-center rounded-[10px] bg-accent-soft text-accent [&_svg]:size-[18px]">
        <MenuIcon name={entry.icon} />
      </span>
      <span className="flex-1">{entry.label}</span>
      <ChevronRight className="size-4 text-subtle" aria-hidden />
    </>
  );
  return entry.path ? (
    <Link href={entry.path} className={row}>
      {body}
    </Link>
  ) : (
    <a href={httpUrl(entry.external_url)} target="_blank" rel="noopener noreferrer" className={row}>
      {body}
    </a>
  );
}
