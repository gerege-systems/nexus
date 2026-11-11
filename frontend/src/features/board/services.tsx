"use client";

/**
 * «Үйлчилгээ» (/board/services): what the person can start here, drawn by the board. The
 * platform's own services first (./catalog) — the person's in any workspace, the organisation's
 * in one — then every service the installed apps offer (MenuDefinition.Place "services") and the
 * requests they take, grouped by app. Signing opens in the board (/board/services/sign). Opening a
 * service never changes the workspace.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Building2, FileSignature, LayoutGrid, Search, UserRound } from "lucide-react";

import EidSignView from "@/features/esign/eid-sign-view";
import { httpUrl } from "@/shared/external-url";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";
import { isHome } from "@/shell/workspace-kind.mjs";
import { ORGANISATION, PERSONAL, useJoinDialogs, type PlatformService } from "./catalog";
import { BoardFrame, useAsks } from "./frame";
import { SideMenu, WithMenu } from "./side-menu";

type Service = { id: string; label: string; description?: string; icon?: string; path?: string; external_url?: string; app_name?: string };

/** Where the session stands, which the screens below follow and never change. */
function useWhere() {
  const { me, isAdmin } = useAccess();
  return { me, isAdmin, home: !me || isHome({ kind: me.workspace_kind }) };
}

/** The board's frame for a services screen, on whichever side the session stands. */
function Frame({ children }: { children: React.ReactNode }) {
  const { me, isAdmin, home } = useWhere();
  const { t } = useI18n();
  const asks = useAsks();
  return (
    <BoardFrame
      side={home ? "me" : "org"}
      me=""
      services
      waiting={asks?.length ?? 0}
      waitingHere={(asks ?? []).filter((n) => n.sender === me?.tenant_name).length}
      sub={home ? undefined : `${me?.tenant_name} · ${t(isAdmin ? "board.role.admin" : "board.role.member")}`}
    >
      {children}
    </BoardFrame>
  );
}

const cardClass =
  "group flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-[22px] text-left hover:border-[var(--board)]";

function CardBody({ icon, label, description }: { icon: React.ReactNode; label: string; description?: string }) {
  const { t } = useI18n();
  return (
    <>
      <span className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)] [&>svg]:size-5">
        {icon}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <b className="text-[16px] font-extrabold">{label}</b>
        {description ? <small className="line-clamp-2 text-[13px] leading-snug text-subtle">{description}</small> : null}
      </span>
      <span className="mt-auto flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--board)]">
        {t("board.services.open")}
        <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </>
  );
}

/** Every service the installed apps offer, and the requests they take; null while it loads. */
function useApps() {
  const [apps, setApps] = useState<Service[] | null>(null);
  useEffect(() => {
    Promise.all([api.getMenus(), api.getRequestKinds().catch(() => [])]).then(
      ([menus, kinds]) =>
        setApps(([...menus.filter((m) => m.place === "services"), ...kinds] as Service[]).filter((s) => s.path || httpUrl(s.external_url))),
      () => setApps([]),
    );
  }, []);
  return apps;
}

/** The services' menu: all, the person's, the organisation's (in one), then one row per app (?g=…). */
function ServicesMenu({ apps, current }: { apps: Service[] | null; current: string }) {
  const { t } = useI18n();
  const { home } = useWhere();
  const names = [...new Set((apps ?? []).map((s) => s.app_name || ""))];
  return (
    <SideMenu
      label={t("board.services")}
      note={t("board.services.note")}
      current={current}
      items={[
        { key: "all", href: "/board/services", icon: <LayoutGrid />, label: t("board.services.all") },
        { key: "personal", href: "/board/services?g=personal", icon: <UserRound />, label: t("board.services.personal") },
        ...(home
          ? []
          : [
              { key: "organisation", href: "/board/services?g=organisation", icon: <Building2 />, label: t("board.services.organisation") },
            ]),
        ...names.map((name) => ({
          key: `app:${name}`,
          href: `/board/services?g=${encodeURIComponent(`app:${name}`)}`,
          icon: <MenuIcon name={(apps ?? []).find((s) => (s.app_name || "") === name)?.icon} />,
          label: name || t("board.services.apps"),
        })),
      ]}
    />
  );
}

export function BoardServices() {
  const { t } = useI18n();
  const { home, isAdmin } = useWhere();
  const apps = useApps();
  const dialogs = useJoinDialogs();
  const [query, setQuery] = useState("");
  const g = useSearchParams().get("g") || "all";

  const needle = query.trim().toLowerCase();
  const hit = (label: string, description = "", app = "") => !needle || `${label} ${description} ${app}`.toLowerCase().includes(needle);
  const own = (list: PlatformService[]) => list.filter((s) => (!s.admin || isAdmin) && hit(t(s.label), t(s.desc)));
  const personal = home && (g === "all" || g === "personal") ? own(PERSONAL) : [];
  const organisation = !home && (g === "all" || g === "organisation") ? own(ORGANISATION) : [];
  const groups = new Map<string, Service[]>();
  for (const s of (apps ?? []).filter((s) => hit(s.label, s.description, s.app_name) && (g === "all" || g === `app:${s.app_name || ""}`)))
    groups.set(s.app_name || "", [...(groups.get(s.app_name || "") ?? []), s]);

  const app = g.startsWith("app:") ? g.slice(4) || t("board.services.apps") : "";
  const [title, sub] =
    g === "personal"
      ? [t("board.services.personal"), t("board.services.sub_personal")]
      : g === "organisation"
        ? [t("board.services.organisation"), t("board.services.sub_organisation")]
        : app
          ? [app, t("board.services.sub_app", { app })]
          : [t("board.services.all"), t("board.services.sub")];
  const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
  const heading = "m-0 pt-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase";
  const section = (title: TranslationKey, list: PlatformService[]) =>
    list.length ? (
      <>
        <h2 className={heading}>{t(title)}</h2>
        <div className={grid}>
          {list.map((s) =>
            s.dialog ? (
              <button key={s.id} type="button" onClick={() => dialogs.open(s.dialog!)} className={cardClass}>
                <CardBody icon={s.icon} label={t(s.label)} description={t(s.desc)} />
              </button>
            ) : (
              <Link key={s.id} href={s.href!} className={cardClass}>
                <CardBody icon={s.icon} label={t(s.label)} description={t(s.desc)} />
              </Link>
            ),
          )}
        </div>
      </>
    ) : null;

  return (
    <Frame>
      <WithMenu menu={<ServicesMenu apps={apps} current={g} />}>
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto flex flex-col gap-1">
            {/* The menu's row that is open, as a settings screen names its part, and what it holds. */}
            <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{title}</h1>
            <span className="text-[13.5px] text-subtle">{sub}</span>
          </div>
          <label className="flex h-[52px] w-full items-center gap-2 rounded-xl border border-line bg-surface px-3.5 sm:w-72">
            <Search aria-hidden className="size-4 text-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("web.services.search")}
              aria-label={t("web.services.search")}
              className="min-w-0 flex-1 bg-transparent text-[14.5px] outline-none placeholder:text-subtle"
            />
          </label>
        </div>

        {section("board.services.personal", personal)}
        {section("board.services.organisation", organisation)}
        {[...groups.entries()].map(([app, items]) => (
          <React.Fragment key={app}>
            <h2 className={heading}>{app || t("board.services.apps")}</h2>
            <div className={grid}>
              {items.map((s) => (
                <Link
                  key={s.id}
                  href={s.path || httpUrl(s.external_url)!}
                  target={s.path ? undefined : "_blank"}
                  rel={s.path ? undefined : "noopener noreferrer"}
                  className={cardClass}
                >
                  <CardBody icon={<MenuIcon name={s.icon} />} label={s.label} description={s.description} />
                </Link>
              ))}
            </div>
          </React.Fragment>
        ))}
        {apps !== null && !personal.length && !organisation.length && groups.size === 0 ? (
          <p className="m-0 py-10 text-center text-[13.5px] text-subtle">{t("board.services.none")}</p>
        ) : null}
        {dialogs.node}
      </WithMenu>
    </Frame>
  );
}

/** «PDF гарын үсэг»: the core's e-ID signing (PIN2), in the board. */
export function BoardSignService() {
  const { t } = useI18n();
  const apps = useApps();
  return (
    <Frame>
      <WithMenu menu={<ServicesMenu apps={apps} current="personal" />}>
        <Link
          href="/board/services?g=personal"
          className="flex items-center gap-1.5 self-start text-[13.5px] font-bold text-subtle hover:text-foreground"
        >
          <ArrowLeft aria-hidden className="size-4" />
          {t("board.services.personal")}
        </Link>
        <div className="flex flex-col gap-1">
          <h1 className="m-0 flex items-center gap-2.5 text-[28px] font-extrabold tracking-[-0.02em] [&>svg]:size-6">
            <FileSignature aria-hidden className="text-[var(--board)]" />
            {t("board.services.sign")}
          </h1>
          <span className="text-[13.5px] text-subtle">{t("board.services.sign_desc")}</span>
        </div>
        <EidSignView />
      </WithMenu>
    </Frame>
  );
}
