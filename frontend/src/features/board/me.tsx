"use client";

/**
 * «Самбар» › «Тойм» of the person's side (/board), after contract.mn's home: the day and a greeting, what
 * waits on the person and what they wait on, their organisations, what organisations ask of them,
 * what they did lately, and services to start. Platform data only — no app's business.
 */

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Clock, FileSignature, Hourglass, Upload } from "lucide-react";
import { cn } from "@gerege-systems/ui";

import { auditAction } from "@/features/console/audit-action";
import { relativeDate } from "@/shared/datetime";
import { useI18n } from "@/shared/i18n";
import { api } from "@/shell/api";
import { MenuIcon } from "@/shell/icons";
import { DashMenu } from "./dash-menu";
import { BoardFrame, card, initials, useAsks } from "./frame";
import { WithMenu } from "./side-menu";

type Profile = Awaited<ReturnType<typeof api.profile>>;
type Dashboard = Awaited<ReturnType<typeof api.profileDashboard>>;
type Item = Awaited<ReturnType<typeof api.getMyItems>>["items"][number];
type Service = { id: string; label: string; icon?: string; path?: string; place?: string };

const DAY = 86_400_000;
const tile = "flex min-w-0 flex-col gap-2 rounded-[18px] border p-[22px]";
const tileIcon = "grid size-11 shrink-0 place-items-center rounded-xl [&>svg]:size-5";

function Tile({
  href,
  icon,
  label,
  value,
  note,
  tone,
}: {
  href: string;
  icon?: React.ReactNode;
  label: string;
  value: React.ReactNode;
  note?: string;
  tone?: "amber";
}) {
  return (
    <Link
      href={href}
      className={cn(
        tile,
        tone === "amber"
          ? "tone-amber border-[var(--tone-line)] bg-[var(--tone-soft)]"
          : "border-line bg-surface hover:border-[var(--board)]",
      )}
    >
      <span className="flex items-center gap-2 text-[14px] font-bold [&>svg]:size-4">
        {icon}
        <span className="flex-1">{label}</span>
        <ChevronRight aria-hidden className="text-subtle" />
      </span>
      <b className="text-[32px] leading-tight font-extrabold">{value ?? "…"}</b>
      {note ? <small className="truncate text-[13px] text-subtle">{note}</small> : null}
    </Link>
  );
}

function Head({ title, href, more }: { title: string; href: string; more: string }) {
  return (
    <div className="flex items-center justify-between border-b border-line px-[22px] py-4">
      <h2 className="m-0 text-[17px] font-extrabold">{title}</h2>
      <Link href={href} className="text-[13.5px] font-bold text-[var(--board)]">
        {more} →
      </Link>
    </div>
  );
}

export function MeBoard() {
  const { t, locale } = useI18n();
  const asks = useAsks();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [mine, setMine] = useState<Item[] | null>(null);
  const [services, setServices] = useState<Service[]>([]);
  useEffect(() => {
    api.profile().then(setProfile, () => {});
    api.profileDashboard().then(setDashboard, () => {});
    api.getMyItems().then(
      (r) => setMine(r.items.filter((i) => i.status === "PENDING")),
      () => setMine([]),
    );
    api.getMenus().then(
      (menus) => setServices((menus as Service[]).filter((m) => m.place === "services" && m.path).slice(0, 2)),
      () => {},
    );
  }, []);

  const now = new Date();
  const hour = now.getHours();
  const greeting = t(hour < 12 ? "board.home.morning" : hour < 18 ? "board.home.day" : "board.home.evening");
  const first = (profile?.name || "").split(/\s+/).filter(Boolean).slice(-1)[0] || "";
  const waiting = asks ?? [];
  const oldest = waiting.length ? Math.max(...waiting.map((a) => Math.floor((Date.now() - +new Date(a.created_at)) / DAY))) : 0;
  const thisMonth = dashboard?.actions_by_month?.slice(-1)[0] ?? 0;
  const orgs = profile?.organisations ?? [];
  const activity = dashboard?.activity ?? [];

  return (
    <BoardFrame side="me" me={profile?.name || ""} waiting={waiting.length}>
      <WithMenu menu={<DashMenu side="me" current="home" />}>
        <div className="flex flex-wrap items-end gap-x-6 gap-y-1">
          <div className="mr-auto flex flex-col gap-1">
            <span className="text-[13px] text-subtle">
              {now.toLocaleDateString(locale === "mn" ? "mn-MN" : "en-GB", { weekday: "short", month: "long", day: "numeric" })}
            </span>
            <h1 className="m-0 text-[30px] font-extrabold tracking-[-0.02em]">{first ? `${greeting}, ${first}` : greeting}</h1>
          </div>
          <span className="text-[14.5px] text-subtle">
            {waiting.length ? (
              <>
                {t("board.home.waits_pre")} <b className="text-foreground">{t("board.home.waits_n", { n: waiting.length })}</b>{" "}
                {t("board.home.waits_post")}
              </>
            ) : (
              t("board.org.clear")
            )}
          </span>
        </div>

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Tile
            href="/account/messages?f=requests"
            tone={waiting.length ? "amber" : undefined}
            icon={<Hourglass aria-hidden />}
            label={t("board.home.on_you")}
            value={asks ? waiting.length : null}
            note={waiting.length ? t("board.home.oldest", { n: oldest }) : t("board.org.clear")}
          />
          <Tile
            href="/account/messages?f=requests"
            icon={<Clock aria-hidden />}
            label={t("board.home.on_others")}
            value={mine ? mine.length : null}
            note={mine?.[0]?.provider}
          />
          <Tile
            href="/board/settings"
            label={t("board.me.my_orgs")}
            value={profile ? orgs.length : null}
            note={orgs.map((o) => o.name).join(", ")}
          />
          <div
            className={cn(
              tile,
              "border-[color-mix(in_srgb,var(--board)_25%,transparent)] bg-[color-mix(in_srgb,var(--board)_12%,transparent)]",
            )}
          >
            <span className="text-[14px] font-bold text-[var(--board)]">{t("board.person")}</span>
            <b className="text-[19px] leading-snug font-extrabold">{t("board.home.month", { n: thisMonth })}</b>
            <Link href="/board/services?g=personal" className="mt-auto text-[14px] font-extrabold text-[var(--board)]">
              {t("board.home.org_cta")} →
            </Link>
          </div>
        </section>

        <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className={cn(card, "flex min-h-[260px] flex-col")}>
            <Head
              title={t("board.home.on_you_list")}
              href="/account/messages?f=requests"
              more={t("board.home.all", { n: waiting.length })}
            />
            {waiting.length === 0 ? (
              <p className="m-0 py-10 text-center text-[13.5px] text-subtle">{t("board.org.clear")}</p>
            ) : (
              waiting.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center gap-3.5 border-b border-line px-[22px] py-3.5 last:border-b-0">
                  <span className={cn(tileIcon, "border border-line bg-surface-hover text-[11px] font-extrabold text-[var(--board)]")}>
                    {initials(a.app) || "·"}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <b className="truncate text-[15px]">{a.title}</b>
                    <small className="truncate text-[13px] text-subtle">{[a.sender, a.app].filter(Boolean).join(" · ")}</small>
                  </span>
                  <small className="shrink-0 text-[13px] font-bold text-subtle">{relativeDate(a.created_at, "", locale)}</small>
                  <Link
                    href={a.link || "/account/messages?f=requests"}
                    className="flex h-[52px] shrink-0 items-center rounded-[10px] border border-line bg-surface px-4 text-[14px] font-bold hover:bg-surface-hover"
                  >
                    {t("board.org.open")}
                  </Link>
                </div>
              ))
            )}
          </div>

          <div className={cn(card, "flex flex-col")}>
            <Head title={t("board.home.recent")} href="/board/report" more={t("board.people.all")} />
            {activity.length === 0 ? (
              <p className="m-0 py-10 text-center text-[13.5px] text-subtle">{t("board.overview.no_activity")}</p>
            ) : (
              activity.slice(0, 4).map((a) => (
                <div key={a.id} className="mx-[22px] flex items-start gap-3 border-b border-line py-3.5 last:border-b-0">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-hover text-[11px] font-extrabold">
                    {initials(profile?.name) || "·"}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[14.5px]">
                      <b>{t("board.home.you")}</b> {auditAction(a.action, t)}
                    </span>
                    <small className="text-[13px] text-subtle">{relativeDate(a.created_at, "", locale)}</small>
                  </span>
                </div>
              ))
            )}
          </div>
        </section>

        <div className="flex items-center justify-between pt-2">
          <h2 className="m-0 text-[17px] font-extrabold">{t("board.home.start")}</h2>
          <Link href="/board/services" className="text-[13.5px] font-bold text-[var(--board)]">
            {t("board.services.all")} →
          </Link>
        </div>
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Link
            href="/board/services/sign"
            className="flex items-center gap-3.5 rounded-[18px] border border-dashed border-line-strong p-[22px] hover:border-[var(--board)]"
          >
            <span className={cn(tileIcon, "bg-surface-hover")}>
              <Upload aria-hidden />
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <b className="text-[15px]">{t("board.services.sign")}</b>
              <small className="text-[13px] text-subtle">{t("board.home.sign_note")}</small>
            </span>
          </Link>
          {(services.length ? services : [{ id: "all", label: t("board.services.all"), path: "/board/services" }]).map((s) => (
            <Link key={s.id} href={s.path!} className={cn(card, "flex items-center gap-3.5 p-[22px] hover:border-[var(--board)]")}>
              <span className={cn(tileIcon, "bg-[color-mix(in_srgb,var(--board)_12%,transparent)] text-[var(--board)]")}>
                {s.icon ? <MenuIcon name={s.icon} /> : <FileSignature aria-hidden />}
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <b className="text-[15px]">{s.label}</b>
                <small className="text-[13px] text-subtle">{t("board.services")}</small>
              </span>
            </Link>
          ))}
        </section>
      </WithMenu>
    </BoardFrame>
  );
}
