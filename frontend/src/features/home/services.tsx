"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Үйлчилгээ», in either workspace: every service the installed apps offer a
// citizen (backend MenuDefinition.Place "services") and every kind of request
// they take (MenuDefinition.Request, GET /menus/requests) — there is no «make a
// request» of its own, a request starts here — and in a home the platform's
// own, asking to join an organisation. Grouped under each app's name: a card
// each on a board, an icon each on a phone, as a phone's home screen draws its apps.

import { useState } from "react";
import Link from "next/link";
import { Building2, ChevronRight, LayoutGrid } from "lucide-react";

import { Skeleton } from "@gerege-systems/ui";
import { httpUrl } from "@/shared/external-url";
import { usePhone } from "@/shared/hooks/use-phone";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { AskToJoinDialog } from "@/features/profile/organisations-section";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";
import { PageHeader } from "@/shell/page-header";
import { isHome } from "@/shell/workspace-kind.mjs";
import type { MenuEntry } from "./app-place";

/** One service: an app's screen (path or external_url), or the platform's own (onClick). */
type Service = Pick<MenuEntry, "id" | "label" | "icon" | "order" | "path" | "external_url" | "description"> & {
  app_id?: string;
  app_name?: string;
  onClick?: () => void;
};

export function Services() {
  const { t } = useI18n();
  const phone = usePhone();
  const { me } = useAccess();
  const [asking, setAsking] = useState(false);
  const all = useResource(
    async () => {
      const [menus, kinds] = await Promise.all([api.getMenus(), api.getRequestKinds().catch(() => [])]);
      return [...menus.filter((m) => m.place === "services"), ...kinds] as Service[];
    },
    { initial: [] as Service[] },
  );

  // The platform's own first, in a home; then one group per app, in the order the apps sort, each in its own order.
  const groups = new Map<string, { name: string; items: Service[] }>();
  if (isHome({ kind: me?.workspace_kind }))
    groups.set("platform", {
      name: t("web.services.platform"),
      items: [{ id: "join", label: t("me.view.ask_title"), icon: "", order: 0, onClick: () => setAsking(true) }],
    });
  for (const entry of all.data
    .filter((m) => m.path || httpUrl(m.external_url))
    .sort((a, b) => (a.app_name || "").localeCompare(b.app_name || "") || a.order - b.order)) {
    const key = entry.app_id || entry.id;
    const group = groups.get(key) ?? { name: entry.app_name || entry.label, items: [] };
    group.items.push(entry);
    groups.set(key, group);
  }

  return (
    <div className="flex w-full flex-col gap-5">
      <PageHeader
        icon={<LayoutGrid className="size-6 text-accent" aria-hidden />}
        title={t("web.services.title")}
        subtitle={t("web.services.sub")}
      />
      {all.loading ? (
        <Skeleton variant="card" className="h-48" />
      ) : groups.size === 0 ? (
        <p className="rounded-3xl border border-line bg-surface px-5 py-8 text-center text-sm text-muted">{t("web.services.none")}</p>
      ) : (
        [...groups.entries()].map(([key, group]) => (
          <section key={key} aria-label={group.name} className="flex flex-col gap-3">
            <h2 className="m-0 text-sm font-bold text-subtle">{group.name}</h2>
            {phone ? (
              <ul className="m-0 grid list-none grid-cols-4 gap-x-2 gap-y-4 p-0">
                {group.items.map((entry) => (
                  <li key={entry.id}>
                    <ServiceLink entry={entry} className="flex flex-col items-center gap-1.5 text-center">
                      <span
                        aria-hidden
                        className="grid size-14 place-items-center rounded-2xl border border-line bg-surface text-accent [&_svg]:size-6"
                      >
                        {entry.onClick ? <Building2 /> : <MenuIcon name={entry.icon} />}
                      </span>
                      <span className="line-clamp-2 text-[12px] leading-tight font-semibold text-foreground">{entry.label}</span>
                    </ServiceLink>
                  </li>
                ))}
              </ul>
            ) : (
              <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2 xl:grid-cols-3">
                {group.items.map((entry) => (
                  <li key={entry.id}>
                    <ServiceLink
                      entry={entry}
                      className="flex h-full items-start gap-3 rounded-3xl text-start border border-line bg-surface p-5 transition-colors hover:border-accent/40"
                    >
                      <span
                        aria-hidden
                        className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&_svg]:size-5"
                      >
                        {entry.onClick ? <Building2 /> : <MenuIcon name={entry.icon} />}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <b className="text-[15px] text-foreground">{entry.label}</b>
                        {entry.description ? <span className="text-sm text-muted">{entry.description}</span> : null}
                      </span>
                      <ChevronRight className="mt-1 size-4 shrink-0 text-subtle" aria-hidden />
                    </ServiceLink>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}
      {asking ? <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => setAsking(false)} /> : null}
    </div>
  );
}

/** A service's own screen: a route of this shell, an external app's address in a tab of its own, or the platform's dialog. */
function ServiceLink({ entry, className, children }: { entry: Service; className: string; children: React.ReactNode }) {
  if (entry.onClick)
    return (
      <button type="button" onClick={entry.onClick} className={`${className} w-full`}>
        {children}
      </button>
    );
  return entry.path ? (
    <Link href={entry.path} className={className}>
      {children}
    </Link>
  ) : (
    <a href={httpUrl(entry.external_url)} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  );
}
