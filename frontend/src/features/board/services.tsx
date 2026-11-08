"use client";

/**
 * «Үйлчилгээ» (/board/services): what the person can start here, drawn by the board. The
 * platform's own first — signing a PDF with eID, the example every deployment has — then every
 * service the installed apps offer (MenuDefinition.Place "services") and the requests they take,
 * a card each, grouped by app. Signing opens in the board (/board/services/sign).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FileSignature, Search } from "lucide-react";

import EidSignView from "@/features/esign/eid-sign-view";
import { httpUrl } from "@/shared/external-url";
import { useI18n } from "@/shared/i18n";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";
import { isHome } from "@/shell/workspace-kind.mjs";
import { BoardFrame, useAsks } from "./frame";

type Service = { id: string; label: string; description?: string; icon?: string; path?: string; external_url?: string; app_name?: string };

/** The board's frame for a services screen, on whichever side the session stands. */
function Frame({ children }: { children: React.ReactNode }) {
  const { me, isAdmin } = useAccess();
  const { t } = useI18n();
  const asks = useAsks();
  const home = !me || isHome({ kind: me.workspace_kind });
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

function Card({ service, href, external }: { service: Service; href: string; external?: boolean }) {
  const { t } = useI18n();
  return (
    <Link
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      className="group flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-[22px] hover:border-[var(--board)]"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)] [&>svg]:size-5">
        {service.id === "sign" ? <FileSignature /> : <MenuIcon name={service.icon} />}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <b className="text-[16px] font-extrabold">{service.label}</b>
        {service.description ? <small className="line-clamp-2 text-[13px] leading-snug text-subtle">{service.description}</small> : null}
      </span>
      <span className="mt-auto flex items-center gap-1.5 text-[13.5px] font-bold text-[var(--board)]">
        {t("board.services.open")}
        <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function BoardServices() {
  const { t } = useI18n();
  const [apps, setApps] = useState<Service[] | null>(null);
  const [query, setQuery] = useState("");
  useEffect(() => {
    Promise.all([api.getMenus(), api.getRequestKinds().catch(() => [])]).then(
      ([menus, kinds]) => setApps([...menus.filter((m) => m.place === "services"), ...kinds] as Service[]),
      () => setApps([]),
    );
  }, []);

  const sign: Service = { id: "sign", label: t("board.services.sign"), description: t("board.services.sign_desc") };
  const needle = query.trim().toLowerCase();
  const hit = (s: Service) => !needle || `${s.label} ${s.description ?? ""} ${s.app_name ?? ""}`.toLowerCase().includes(needle);
  const groups = new Map<string, Service[]>();
  for (const s of (apps ?? []).filter((s) => (s.path || httpUrl(s.external_url)) && hit(s)))
    groups.set(s.app_name || "", [...(groups.get(s.app_name || "") ?? []), s]);
  const grid = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";
  const heading = "m-0 pt-2 text-[11.5px] font-extrabold tracking-[0.08em] text-subtle uppercase";

  return (
    <Frame>
      <div className="flex flex-wrap items-center gap-3">
        <div className="mr-auto flex flex-col gap-1">
          <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.services")}</h1>
          <span className="text-[13.5px] text-subtle">{t("board.services.sub")}</span>
        </div>
        <label className="flex h-11 w-full items-center gap-2 rounded-xl border border-line bg-surface px-3.5 sm:w-72">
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

      {hit(sign) ? (
        <>
          <h2 className={heading}>{t("web.services.platform")}</h2>
          <div className={grid}>
            <Card service={sign} href="/board/services/sign" />
          </div>
        </>
      ) : null}
      {[...groups.entries()].map(([app, items]) => (
        <React.Fragment key={app}>
          <h2 className={heading}>{app || t("board.services.apps")}</h2>
          <div className={grid}>
            {items.map((s) => (
              <Card key={s.id} service={s} href={s.path || httpUrl(s.external_url)!} external={!s.path} />
            ))}
          </div>
        </React.Fragment>
      ))}
      {apps !== null && !hit(sign) && groups.size === 0 ? (
        <p className="m-0 py-10 text-center text-[13.5px] text-subtle">{t("board.services.none")}</p>
      ) : null}
    </Frame>
  );
}

/** «PDF гарын үсэг»: the core's eID signing (PIN2), in the board. */
export function BoardSignService() {
  const { t } = useI18n();
  return (
    <Frame>
      <Link
        href="/board/services"
        className="flex items-center gap-1.5 self-start text-[13.5px] font-bold text-subtle hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" />
        {t("board.services")}
      </Link>
      <div className="flex flex-col gap-1">
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">{t("board.services.sign")}</h1>
        <span className="text-[13.5px] text-subtle">{t("board.services.sign_desc")}</span>
      </div>
      <EidSignView />
    </Frame>
  );
}
