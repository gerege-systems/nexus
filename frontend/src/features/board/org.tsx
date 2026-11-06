"use client";

/**
 * «Байгууллага» (/board/org): what the organisation waits on the person for, under its own
 * sections. Several organisations: one row of tabs, each with what waits there. Opened from the
 * person's home, the session moves to the organisation used last (or the first).
 *
 * OrgFrame is the organisation's side of the board — tabs, sections — and frames every
 * organisation screen too while the console's platform.dashboard is "board" (./board-shell).
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Settings } from "lucide-react";
import { Spinner, cn } from "@gerege-systems/ui";

import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { asksSomething } from "@/shared/notification-asks";
import { useAccess } from "@/shell/access";
import { api } from "@/shell/api";
import { useTenants } from "@/shell/tenant-choices";
import { isHome } from "@/shell/workspace-kind.mjs";
import { BoardFrame, Count, card, initials, useAsks } from "./frame";

const LAST = "board-org";

export type Section = "todo" | "documents" | "people" | "reports" | "manage" | null;

const SECTIONS = [
  ["documents", "board.org.documents", "/apps/documents"],
  ["people", "board.org.people", "/settings/access"],
  ["reports", "board.org.reports", "/reports"],
] as const;

/** The organisation's side: the switch, the organisations' tabs, the sections, then the page. */
export function OrgFrame({
  current,
  enter,
  wide,
  below,
  children,
}: {
  current: Section;
  /** From the home, move into an organisation (the board's own page; core screens have OrganisationOnly). */
  enter?: boolean;
  wide?: boolean;
  below?: React.ReactNode;
  children: (org: { name: string; atHome: boolean; asks: ReturnType<typeof useAsks> }) => React.ReactNode;
}) {
  const { t } = useI18n();
  const { me, isAdmin } = useAccess();
  const { tenants, switching, switchTo } = useTenants(true);
  const asks = useAsks();

  const orgs = tenants?.filter((o) => !isHome(o)) ?? null;
  const atHome = !!me && isHome({ kind: me.workspace_kind });

  // From the home: into an organisation, the one used last if it is still theirs.
  useEffect(() => {
    if (!enter || !atHome || !orgs?.length || switching) return;
    const last = localStorage.getItem(LAST);
    void switchTo(orgs.find((o) => o.id === last)?.id ?? orgs[0].id, true);
  }, [enter, atHome, orgs, switching, switchTo]);
  useEffect(() => {
    if (me && !atHome && me.tenant_id) localStorage.setItem(LAST, me.tenant_id);
  }, [me, atHome]);

  const name = me?.tenant_name || "";
  const role = t(isAdmin ? "board.role.admin" : "board.role.member");
  const waitingIn = (org: string) => (asks ?? []).filter((n) => n.sender === org).length;
  const several = (orgs?.length ?? 0) > 1;

  const tabs = several ? (
    <nav
      aria-label={t("board.orgs")}
      className="flex items-center gap-2 overflow-x-auto border-b border-line bg-accent-soft px-4 py-2.5 sm:px-8"
    >
      {orgs!.map((o) => {
        const here = o.id === me?.tenant_id;
        return (
          <button
            key={o.id}
            type="button"
            disabled={switching || here}
            onClick={() => void switchTo(o.id, true)}
            aria-current={here ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2.5 rounded-[11px] border bg-surface px-3.5 text-[13.5px]",
              here ? "border-[1.5px] border-accent font-bold" : "border-line font-semibold text-subtle",
            )}
          >
            <span
              className={cn(
                "grid size-6 place-items-center rounded-[7px] text-[10px] font-extrabold",
                here ? "bg-accent text-on-accent" : "bg-accent-soft text-accent",
              )}
            >
              {initials(o.name)}
            </span>
            {o.name}
            {here ? <span className="text-[11.5px] font-semibold text-subtle">{role}</span> : null}
            <Count n={waitingIn(o.name)} />
          </button>
        );
      })}
      <Link
        href="/join"
        aria-label={t("board.join")}
        title={t("board.join")}
        className="grid size-10 shrink-0 place-items-center rounded-[11px] border-[1.5px] border-dashed border-line-strong text-subtle"
      >
        <Plus aria-hidden className="size-4" />
      </Link>
    </nav>
  ) : null;

  const tab = (on: boolean) =>
    cn(
      "flex items-center gap-2 text-sm whitespace-nowrap",
      on ? "font-bold text-accent shadow-[inset_0_-2px_0_var(--accent)]" : "text-subtle hover:text-foreground",
    );
  const sections = (
    <nav
      aria-label={t("board.org")}
      className="flex h-[52px] items-stretch gap-7 overflow-x-auto border-b border-line bg-surface px-4 sm:px-8"
    >
      <Link href="/board/org" aria-current={current === "todo" ? "page" : undefined} className={tab(current === "todo")}>
        {t("board.org.todo")} <Count n={(asks ?? []).filter((n) => n.sender === name).length} />
      </Link>
      {SECTIONS.map(([key, label, href]) => (
        <Link key={key} href={href} aria-current={current === key ? "page" : undefined} className={tab(current === key)}>
          {t(label)}
        </Link>
      ))}
      <Link
        href="/settings/general"
        aria-current={current === "manage" ? "page" : undefined}
        className={cn(tab(current === "manage"), "ml-auto gap-1.5")}
      >
        <Settings aria-hidden className="size-4" />
        {t("board.org.manage")}
      </Link>
    </nav>
  );

  return (
    <BoardFrame
      side="org"
      me={me?.name || ""}
      waiting={asks?.length ?? 0}
      wide={wide}
      aside={
        !several && name && !atHome ? (
          <span className="flex flex-col gap-px text-[12.5px] text-subtle">
            <b className="text-sm text-foreground">{name}</b>
            {t("board.you_are", { role })}
          </span>
        ) : null
      }
      below={
        <>
          {tabs}
          {sections}
          {below}
        </>
      }
    >
      {!me || orgs === null || (enter && atHome && orgs.length > 0) ? <Spinner /> : children({ name, atHome, asks })}
    </BoardFrame>
  );
}

export function OrgBoard() {
  return (
    <OrgFrame current="todo" enter>
      {({ name, atHome, asks }) => (atHome ? <NoOrg /> : <Todo name={name} asks={asks} />)}
    </OrgFrame>
  );
}

function NoOrg() {
  const { t } = useI18n();
  return (
    <div className={cn(card, "flex flex-col items-start gap-3 p-6")}>
      <p className="text-sm text-subtle">{t("board.no_org")}</p>
      <Link href="/join" className="flex h-10 items-center gap-2 rounded-[10px] bg-accent px-4 text-sm font-bold text-on-accent">
        <Plus aria-hidden className="size-4" />
        {t("board.join")}
      </Link>
    </div>
  );
}

function Todo({ name, asks }: { name: string; asks: ReturnType<typeof useAsks> }) {
  const { t, locale } = useI18n();
  const [sent, setSent] = useState<number | null>(null);
  const [week, setWeek] = useState<number | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const here = (asks ?? []).filter((n) => n.sender === name);

  useEffect(() => {
    api.getMyItems().then(
      (r) => setSent(r.items.filter((i) => i.status === "PENDING").length),
      () => setSent(0),
    );
    api.getOrganisationDashboard().then(
      (d) => setWeek(d.actions_last_7_days),
      () => setWeek(0),
    );
    api.getMyNotifications("", true).then(
      (r) => setNotice(r.items.find((n) => !asksSomething(n))?.title ?? ""),
      () => setNotice(""),
    );
  }, []);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="m-0 text-[28px] font-extrabold tracking-[-0.02em]">
          {here.length ? t("board.org.waiting", { n: here.length }) : t("board.org.clear")}
        </h1>
        <Link href="/account/sign" className="flex h-11 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent">
          <Plus aria-hidden className="size-4" />
          {t("board.org.new")}
        </Link>
      </div>

      {here.length ? (
        <section className={cn(card, "overflow-hidden")}>
          {here.map((n) => (
            <div
              key={n.id}
              className="flex min-h-[76px] flex-wrap items-center gap-x-4 gap-y-3 border-b border-line px-[22px] py-3.5 last:border-b-0"
            >
              <span className="flex min-w-0 flex-[1_1_360px] flex-col gap-[5px]">
                <b className="text-[15px]">{n.title}</b>
                <span className="text-[13px] text-subtle">
                  <span className="rounded-md bg-surface-hover px-2 py-px font-semibold text-foreground">{n.app}</span>
                  {" · "}
                  {relativeDate(n.created_at, "", locale)}
                </span>
              </span>
              <Link
                href={n.link || "/account/requests"}
                className="flex h-10 items-center rounded-[10px] bg-accent px-4 text-[13.5px] font-bold text-on-accent"
              >
                {t("board.org.open")}
              </Link>
            </div>
          ))}
        </section>
      ) : null}

      <section className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <Figure label={t("board.org.sent")} value={sent} />
        <Figure label={t("board.org.week")} value={week} />
        <div className={cn(card, "flex flex-col gap-1.5 rounded-2xl p-[18px]")}>
          <span className="text-[13px] text-subtle">{t("board.org.notice")}</span>
          <b className="text-[15px] leading-[1.4] font-bold">{notice === null ? "…" : notice || t("board.org.no_notice")}</b>
        </div>
      </section>
    </>
  );
}

function Figure({ label, value }: { label: string; value: number | null }) {
  return (
    <div className={cn(card, "flex flex-col gap-1.5 rounded-2xl p-[18px]")}>
      <span className="text-[13px] text-subtle">{label}</span>
      <b className="text-[26px] font-extrabold">{value ?? "…"}</b>
    </div>
  );
}
