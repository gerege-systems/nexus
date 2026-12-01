"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Үйлчилгээ», in either workspace: every service the installed apps offer a
// citizen (backend MenuDefinition.Place "services") and every kind of request
// they take (MenuDefinition.Request, GET /menus/requests) — there is no «make a
// request» of its own, a request starts here — and the platform's own
// (signing, the signed documents). One list on a computer and a phone alike
// (2026-11-14): the title and its line, a search once there are enough to
// search, the starred ones first, then a section per app — named only when
// there is more than one. Choosing a service starts it. The chips per app and
// the tiles/rows switch are gone: they repeated what the sections say.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, Store } from "lucide-react";

import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { BoardSide, Named, useBoardSide } from "@/shared/board-side";
import { httpUrl } from "@/shared/external-url";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { isHome } from "@/shell/workspace-kind.mjs";
import { ServiceRow, type Service } from "./service-parts";
import { OfferedServices } from "./offered-services";

const PINNED_KEY = "gerege_pinned_services";
const PLATFORM = "platform";

type Section = { key: string; name: string; items: Service[] };

export function Services() {
  const { t } = useI18n();
  const router = useRouter();
  const { me } = useAccess();
  const home = isHome({ kind: me?.workspace_kind });
  const [query, setQuery] = useState("");
  // The app chosen in the right panel to narrow the list to; none, every app.
  const [only, setOnly] = useState("");
  const slot = useBoardSide();
  const [pinned, setPinned] = useState<string[]>([]);
  // The star is this browser's.
  useEffect(() => {
    setPinned(JSON.parse(localStorage.getItem(PINNED_KEY) || "[]"));
  }, []);
  const pin = (id: string) => {
    const next = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id];
    localStorage.setItem(PINNED_KEY, JSON.stringify(next));
    setPinned(next);
  };

  const all = useResource(
    async () => {
      const [menus, kinds] = await Promise.all([api.getMenus(), api.getRequestKinds().catch(() => [])]);
      return [...menus.filter((m) => m.place === "services"), ...kinds.map((k) => ({ ...k, request: true }))] as Service[];
    },
    { initial: [] as Service[] },
  );
  const services: Service[] = [
    // A home's own: signing any PDF with the person's e-ID (/account/sign).
    ...(home
      ? [
          {
            id: "sign",
            label: t("web.services.sign"),
            description: t("web.services.sign_desc"),
            icon: "pen-line",
            order: 1,
            path: "/account/sign",
          },
        ]
      : []),
    ...all.data.filter((s) => s.path || httpUrl(s.external_url)),
  ];

  // A section per app, the platform's first, then the apps by name; each app's services in its own order.
  const sections = new Map<string, Section>();
  for (const s of [...services].sort((a, b) => (a.app_name || "").localeCompare(b.app_name || "") || a.order - b.order)) {
    const key = s.app_id || PLATFORM;
    const section = sections.get(key) ?? { key, name: s.app_name || t("web.services.platform"), items: [] };
    section.items.push(s);
    sections.set(key, section);
  }
  const needle = query.trim().toLowerCase();
  const hit = (s: Service) => !needle || `${s.label} ${s.description ?? ""} ${s.app_name ?? ""}`.toLowerCase().includes(needle);
  const shown = [...sections.values()]
    .filter((section) => !only || section.key === only)
    .map((section) => ({ ...section, items: section.items.filter(hit) }))
    .filter((section) => section.items.length);
  const saved = shown.flatMap((section) => section.items).filter((s) => pinned.includes(s.id));
  const named = sections.size > 1 || saved.length > 0;

  // A service starts at once: its screen, its external address, or the platform's dialog.
  const run = (s: Service) => {
    if (s.onClick) s.onClick();
    else if (s.path) router.push(s.path);
    else window.open(httpUrl(s.external_url), "_blank", "noopener,noreferrer");
  };
  const group = (key: string, name: string | null, items: Service[]) => (
    <section key={key} className="flex flex-col gap-2">
      {name ? <h2 className="m-0 px-1 text-[13px] font-semibold text-subtle uppercase">{name}</h2> : null}
      <div className="overflow-hidden rounded-3xl border border-line bg-surface">
        {items.map((s) => (
          <ServiceRow key={s.id} service={s} pinned={pinned.includes(s.id)} onPin={() => pin(s.id)} onOpen={() => run(s)} />
        ))}
      </div>
    </section>
  );

  const searchBox = (
    <label className="relative">
      <span className="sr-only">{t("web.services.search")}</span>
      <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2 text-subtle" />
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={t("web.services.search")}
        className="h-11 w-full rounded-xl border-0 bg-background-muted pr-3 pl-10 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
  const storePromo = (
    <section className="flex flex-wrap items-center gap-3.5 rounded-3xl border border-dashed border-accent/30 bg-accent-soft px-5 py-4">
      <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-surface text-accent [&_svg]:size-5">
        <Store />
      </span>
      <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
        <b>{t("web.services.more")}</b>
        <span className="text-sm text-subtle">{t("web.services.more_sub")}</span>
      </span>
      <Link
        href="/apps"
        className="flex h-11 items-center rounded-full bg-accent px-[18px] text-sm font-bold text-on-accent hover:text-on-accent"
      >
        {t("web.services.store")} →
      </Link>
    </section>
  );
  return (
    <div className="flex w-full max-w-3xl flex-col gap-5">
      {/* On a computer finding a service is the right panel's (shared/board-side): the search, the apps to narrow
          to, and where to get more. */}
      {slot ? (
        <BoardSide title={t("web.services.search")} sub={t("web.services.search_sub")}>
          {searchBox}
          {sections.size > 1 ? (
            <div className="flex flex-wrap gap-2">
              {[{ key: "", name: t("board.services.all") }, ...sections.values()].map((section) => (
                <button
                  key={section.key}
                  type="button"
                  aria-pressed={only === section.key}
                  onClick={() => setOnly(section.key)}
                  className={cn(
                    "h-8 rounded-full border px-3 text-xs font-semibold",
                    only === section.key ? "border-accent bg-accent-soft text-accent" : "border-line text-muted hover:bg-background-muted",
                  )}
                >
                  {section.name}
                </button>
              ))}
            </div>
          ) : null}
          {home ? null : storePromo}
        </BoardSide>
      ) : null}
      <header>
        <h1 className="m-0">
          <Named>{t("web.services.title")}</Named>
        </h1>
        <p className="m-0 mt-2 text-sm text-subtle">{t("web.services.sub")}</p>
      </header>

      {!slot && services.length > 6 ? searchBox : null}

      {all.loading ? (
        <Skeleton variant="card" className="h-48" />
      ) : shown.length === 0 ? (
        <section className="flex flex-col items-center gap-2 rounded-3xl border border-line bg-surface px-6 py-12 text-center">
          <b>{needle ? t("web.services.not_found", { q: query.trim() }) : t("web.services.none")}</b>
          <span className="text-sm text-subtle">{t("web.services.not_found_hint")}</span>
        </section>
      ) : (
        <>
          {saved.length ? group("saved", t("web.services.saved"), saved) : null}
          {shown.map((section) => group(section.key, named ? section.name : null, section.items))}
        </>
      )}

      <OfferedServices needle={needle} />

      {/* The App Store is an organisation's: a person installs nothing. */}
      {home || slot ? null : storePromo}
    </div>
  );
}
