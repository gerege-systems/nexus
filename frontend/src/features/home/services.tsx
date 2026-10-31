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
// own, asking to join an organisation (docs/REQUESTS.md). As the 2026-10
// design draws it: a search, a chip per app, a section per app as tiles or
// rows, the starred ones first (./service-parts, ./service-phone). Choosing a
// service starts it.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { LayoutGrid, List, Search, Star, Store } from "lucide-react";

import { Skeleton, cn } from "@gerege-systems/ui";
import { AskToJoinDialog } from "@/features/profile/organisations-section";
import { httpUrl } from "@/shared/external-url";
import { usePhone } from "@/shared/hooks/use-phone";
import { useResource } from "@/shared/hooks/use-resource";
import { useI18n } from "@/shared/i18n";
import { toneFor } from "@/shared/tones";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { request } from "@/shared/api/request";
import { MenuIcon } from "@/shell/icons";
import { isHome } from "@/shell/workspace-kind.mjs";
import { ServiceRow, ServiceTile, type Service } from "./service-parts";
import { PhoneAppSheet, PhoneRow, PhoneServicesHead, PhoneTile } from "./service-phone";

const PINNED_KEY = "gerege_pinned_services";
const VIEW_KEY = "gerege_services_view";
const PLATFORM = "platform";

type Section = { key: string; name: string; provider: string; icon: string; items: Service[] };

// The demo's services' icons, written out so the icon map picks them up (scripts/generate-icon-map.mjs).
const DEMO_ICONS = {
  certificate: { icon: "file-text" },
  appointment: { icon: "calendar" },
  complaint: { icon: "message-square" },
  consent: { icon: "shield-check" },
};

export function Services() {
  const { t } = useI18n();
  const phone = usePhone();
  const router = useRouter();
  const { me } = useAccess();
  const [query, setQuery] = useState("");
  const [app, setApp] = useState("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [pinned, setPinned] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const [choosing, setChoosing] = useState(false);
  // The star and the view are this browser's, as the store's view is.
  useEffect(() => {
    setPinned(JSON.parse(localStorage.getItem(PINNED_KEY) || "[]"));
    if (localStorage.getItem(VIEW_KEY) === "list") setView("list");
  }, []);
  const pin = (id: string) => {
    const next = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id];
    localStorage.setItem(PINNED_KEY, JSON.stringify(next));
    setPinned(next);
  };
  const pickView = (next: "grid" | "list") => {
    localStorage.setItem(VIEW_KEY, next);
    setView(next);
  };

  const all = useResource(
    async () => {
      const [menus, kinds, demo] = await Promise.all([
        api.getMenus(),
        api.getRequestKinds().catch(() => []),
        request<{ enabled: boolean }>("/demo/config").catch(() => ({ enabled: false })),
      ]);
      // «Демо хүсэлт», where DEMO_REQUESTS is on: the request model's every kind, to try (features/demo).
      const demos: Service[] = demo.enabled
        ? (["certificate", "appointment", "complaint", "consent"] as const).map((k, i) => ({
            id: `demo:${k}`,
            label: t(`web.demo.kind.${k}`),
            description: t(`web.demo.desc.${k}`),
            icon: DEMO_ICONS[k].icon,
            order: i,
            path: `/account/demo?kind=${k}`,
            app_id: "io.gerege.nexus.demo",
            app_name: t("web.demo.title"),
            request: k !== "consent",
          }))
        : [];
      return [...menus.filter((m) => m.place === "services"), ...kinds.map((k) => ({ ...k, request: true })), ...demos] as Service[];
    },
    { initial: [] as Service[] },
  );
  const services: Service[] = [
    ...(isHome({ kind: me?.workspace_kind })
      ? [
          {
            id: "join",
            label: t("me.view.ask_title"),
            description: t("web.services.join_desc"),
            icon: "",
            order: 0,
            request: true,
            onClick: () => setAsking(true),
          },
        ]
      : []),
    ...all.data.filter((s) => s.path || httpUrl(s.external_url)),
  ];

  // A section per app, the platform's first, then the apps by name; each app's services in its own order.
  const sections = new Map<string, Section>();
  for (const s of [...services].sort((a, b) => (a.app_name || "").localeCompare(b.app_name || "") || a.order - b.order)) {
    const key = s.app_id || PLATFORM;
    const section = sections.get(key) ?? {
      key,
      name: s.app_name || t("web.services.platform"),
      provider: s.app_id || "",
      icon: s.onClick ? "" : s.icon,
      items: [],
    };
    section.items.push(s);
    sections.set(key, section);
  }
  const needle = query.trim().toLowerCase();
  const hit = (s: Service) => !needle || `${s.label} ${s.description ?? ""} ${s.app_name ?? ""}`.toLowerCase().includes(needle);
  const shown = [...sections.values()]
    .map((section) => ({ ...section, items: section.items.filter((s) => (app === "all" || section.key === app) && hit(s)) }))
    .filter((section) => section.items.length);
  const saved = app === "all" ? shown.flatMap((section) => section.items).filter((s) => pinned.includes(s.id)) : [];
  const chips = [
    { key: "all", name: t("web.services.all"), n: services.filter(hit).length, icon: "" },
    ...[...sections.values()].map((section) => ({
      key: section.key,
      name: section.name,
      n: section.items.filter(hit).length,
      icon: section.icon,
    })),
  ];

  // A service starts at once: its screen, its external address, or the platform's dialog.
  const run = (s: Service) => {
    if (s.onClick) s.onClick();
    else if (s.path) router.push(s.path);
    else window.open(httpUrl(s.external_url), "_blank", "noopener,noreferrer");
  };
  const body = (items: Service[]) =>
    phone && view === "grid" ? (
      <div className="grid grid-cols-2 gap-2.5">
        {items.map((s) => (
          <PhoneTile key={s.id} service={s} pinned={pinned.includes(s.id)} onPin={() => pin(s.id)} onOpen={() => run(s)} />
        ))}
      </div>
    ) : phone ? (
      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        {items.map((s) => (
          <PhoneRow key={s.id} service={s} pinned={pinned.includes(s.id)} onPin={() => pin(s.id)} onOpen={() => run(s)} />
        ))}
      </div>
    ) : view === "grid" ? (
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,250px),1fr))] gap-3">
        {items.map((s) => (
          <ServiceTile key={s.id} service={s} pinned={pinned.includes(s.id)} onPin={() => pin(s.id)} onOpen={() => run(s)} />
        ))}
      </div>
    ) : (
      <div className="overflow-hidden rounded-[20px] border border-line bg-surface">
        {items.map((s) => (
          <ServiceRow key={s.id} service={s} pinned={pinned.includes(s.id)} onPin={() => pin(s.id)} onOpen={() => run(s)} />
        ))}
      </div>
    );
  const heading = (key: string, name: string, n: number, icon: React.ReactNode, provider = "") => (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden
        className={cn(
          `tone-${key === "saved" ? "amber" : toneFor(key)}`,
          "grid size-[30px] place-items-center rounded-[10px] bg-[var(--tone-soft)] text-[var(--tone-fg)] [&_svg]:size-[15px]",
        )}
      >
        {icon}
      </span>
      <h2 className="m-0 text-base font-extrabold">{name}</h2>
      <span className="rounded-full bg-background-muted px-2 py-0.5 font-mono text-[11px] font-bold text-muted">{n}</span>
      <span aria-hidden className="h-px flex-1 bg-line" />
      {provider ? (
        <span className="font-mono text-[11px] font-semibold whitespace-nowrap text-subtle max-sm:hidden">{provider}</span>
      ) : null}
    </div>
  );

  return (
    <div className={cn("flex w-full flex-col", phone ? "gap-5" : "gap-[22px]")}>
      {phone ? (
        <PhoneServicesHead
          view={view}
          onView={pickView}
          query={query}
          onQuery={setQuery}
          chosen={app === "all" ? null : (chips.find((chip) => chip.key === app) ?? null)}
          onChoose={() => setChoosing(true)}
        />
      ) : (
        <>
          <div className="flex items-end gap-4 max-sm:flex-col max-sm:items-stretch">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <h1 className="m-0 flex items-center gap-2.5 text-[26px] font-extrabold tracking-[-0.02em] text-foreground">
                <LayoutGrid className="size-[26px] text-accent" aria-hidden />
                {t("web.services.title")}
              </h1>
              <p className="m-0 text-sm text-muted">{t("web.services.sub")}</p>
            </div>
            <label className="flex h-[46px] w-80 items-center gap-2.5 rounded-[14px] border border-line bg-surface ps-3.5 pe-1.5 text-muted max-sm:w-auto">
              <Search className="size-[18px] shrink-0" aria-hidden />
              <span className="sr-only">{t("web.services.search")}</span>
              <input
                type="text"
                role="searchbox"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("web.services.search")}
                className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-foreground outline-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("web.services.clear")}
                  className="size-[34px] rounded-full bg-background-muted font-bold text-muted"
                >
                  ×
                </button>
              ) : null}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div role="radiogroup" aria-label={t("web.services.apps")} className="flex min-w-0 flex-1 flex-wrap gap-2">
              {chips.map((chip) => {
                const on = app === chip.key;
                return (
                  <button
                    key={chip.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setApp(chip.key)}
                    className={cn(
                      "flex h-10 items-center gap-2 rounded-full border ps-2.5 pe-3.5 text-[13px] font-bold",
                      on ? "border-foreground bg-foreground text-background" : "border-line bg-surface text-foreground",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "grid size-6 place-items-center rounded-full [&_svg]:size-[13px]",
                        on
                          ? "bg-background/20"
                          : chip.key === "all"
                            ? "bg-background-muted text-muted"
                            : `tone-${toneFor(chip.key)} bg-[var(--tone-soft)] text-[var(--tone-fg)]`,
                      )}
                    >
                      {chip.key === "all" ? <LayoutGrid /> : <MenuIcon name={sections.get(chip.key)?.icon || "layout-grid"} />}
                    </span>
                    {chip.name}
                    <span className="font-mono text-[11px] opacity-70">{chip.n}</span>
                  </button>
                );
              })}
            </div>
            <div role="group" aria-label={t("web.services.view")} className="flex rounded-xl bg-background-muted p-[3px]">
              {(["grid", "list"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => pickView(v)}
                  aria-pressed={view === v}
                  aria-label={t(v === "grid" ? "web.services.view_grid" : "web.services.view_list")}
                  className={cn(
                    "grid h-9 w-10 place-items-center rounded-[9px] text-foreground [&_svg]:size-4",
                    view === v && "bg-surface",
                  )}
                >
                  {v === "grid" ? <LayoutGrid /> : <List />}
                </button>
              ))}
            </div>
          </div>
        </>
      )}

      {all.loading ? (
        <Skeleton variant="card" className="h-48" />
      ) : shown.length === 0 ? (
        <section className="flex flex-col items-center gap-2.5 rounded-3xl border border-line bg-surface px-6 py-12 text-center">
          <span className="grid size-14 place-items-center rounded-full bg-background-muted text-subtle">
            <Search className="size-6" aria-hidden />
          </span>
          <b className="text-base">{needle ? t("web.services.not_found", { q: query.trim() }) : t("web.services.none")}</b>
          <span className="text-[13px] text-muted">{t(phone ? "web.services.not_found_phone" : "web.services.not_found_hint")}</span>
        </section>
      ) : (
        <>
          {saved.length ? (
            <section className="flex flex-col gap-3">
              {heading("saved", t("web.services.saved"), saved.length, <Star />)}
              {body(saved)}
            </section>
          ) : null}
          {shown.map((section) => (
            <section key={section.key} className="flex flex-col gap-3">
              {heading(
                section.key,
                section.name,
                section.items.length,
                section.icon ? <MenuIcon name={section.icon} /> : <LayoutGrid />,
                section.provider,
              )}
              {body(section.items)}
            </section>
          ))}
        </>
      )}

      <section
        className={cn(
          "flex rounded-[20px] border border-dashed border-accent/30 bg-accent-soft",
          phone ? "flex-col gap-2.5 p-4" : "flex-wrap items-center gap-3.5 px-5 py-[18px]",
        )}
      >
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-surface text-accent max-md:hidden [&_svg]:size-5"
        >
          <Store />
        </span>
        <span className="flex min-w-[200px] flex-1 flex-col gap-0.5">
          <b className="text-[15px]">{t("web.services.more")}</b>
          <span className="text-[13px] text-muted">{t("web.services.more_sub")}</span>
        </span>
        <Link
          href={isHome({ kind: me?.workspace_kind }) ? "/account/apps" : "/apps"}
          className={cn(
            "flex items-center bg-accent px-[18px] text-sm font-bold text-on-accent hover:text-on-accent",
            phone ? "h-11 self-start rounded-xl" : "h-[42px] rounded-full",
          )}
        >
          {t("web.services.store")} →
        </Link>
      </section>

      {phone ? (
        <PhoneAppSheet
          open={choosing}
          onOpenChange={setChoosing}
          chips={chips}
          chosen={app}
          onPick={(key) => {
            setApp(key);
            setChoosing(false);
          }}
        />
      ) : null}
      {asking ? <AskToJoinDialog onClose={() => setAsking(false)} onAsked={() => setAsking(false)} /> : null}
    </div>
  );
}
