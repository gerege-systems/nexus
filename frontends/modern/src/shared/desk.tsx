"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Нүүр» as esign's desk (docs/FRONTEND_MODERN.md, «Дэлгэцийн дүрэм»): one screen that answers «what waits on me, what
// do I press now». Left, «Таны ээлж» — each thing as a card with its state dot; middle, the one picked: one plain
// sentence, then the facts; right, «Одоо»: the turn card and ONE main button at the foot. Nothing waiting: it says so,
// and the normal rows fold into one line. The person's and the organisation's desks feed it their own items.

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/shared/i18n";

export type DeskItem = {
  id: string;
  icon: React.ReactNode;
  title: string;
  /** One line under the title: who, how long it waited. */
  sub: string;
  /** The middle's one plain sentence: what is happening, what it means. */
  sentence: string;
  /** The facts under it, label and value. */
  facts?: [string, string][];
  /** «Одоо»'s one main button. */
  action: { label: string; href?: string; onClick?: () => void };
  /** The dot: yellow — your turn; red — something is wrong. */
  dot?: "turn" | "wrong";
};

const panel = "rounded-[var(--r-panel)] border border-line bg-surface";

function Dot({ kind }: { kind?: DeskItem["dot"] }) {
  return (
    <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", kind === "wrong" ? "bg-[var(--c-red)]" : "bg-[var(--c-yellow)]")} />
  );
}

export function Main({ action: given }: { action: DeskItem["action"] }) {
  // A label that brings its own arrow («Бөглөх →») gets the button's one arrow only.
  const action = { ...given, label: given.label.replace(/\s*[→›]\s*$/, "") };
  const cls =
    "flex h-[var(--h-btn)] w-full items-center justify-center gap-2 rounded-[var(--r-btn)] bg-primary text-[length:var(--t-16)] font-extrabold text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 [&>svg]:size-5";
  return action.href ? (
    <Link href={action.href} className={cls} onClick={action.onClick}>
      {action.label}
      <ArrowRight aria-hidden />
    </Link>
  ) : (
    <button type="button" className={cls} onClick={action.onClick}>
      {action.label}
      <ArrowRight aria-hidden />
    </button>
  );
}

export function Desk({
  items,
  loading,
  normal,
}: {
  items: DeskItem[];
  loading?: boolean;
  /** What is in order, folded into «Бусад бүгд хэвийн · N» and opened from it: a label and where it goes. */
  normal: { label: string; href: string }[];
}) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<string | null>(null);
  const [showNormal, setShowNormal] = useState(false);
  const item = items.find((i) => i.id === picked) ?? items[0];
  const height = "lg:sticky lg:top-[72px] lg:h-[calc(100dvh-92px)] lg:overflow-y-auto";
  return (
    // data-three: the frame leaves its margins to these panels (portals/me/board/frame).
    <div data-three className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[310px_minmax(0,1fr)_340px] lg:px-5 lg:pb-5">
      {/* Left: what waits on the reader. */}
      <nav aria-label={t("desk.turn")} className={cn(panel, height, "flex flex-col gap-2 p-4")}>
        <h2 className="m-0 px-1 pb-1 text-[length:var(--t-20)] font-extrabold text-foreground">{t("desk.turn")}</h2>
        {loading ? <p className="m-0 px-1 text-[length:var(--t-14)] text-muted-foreground">{t("base.message.loading")}</p> : null}
        {items.map((i) => (
          <button
            key={i.id}
            type="button"
            aria-current={i.id === item?.id ? "true" : undefined}
            onClick={() => setPicked(i.id)}
            className={cn(
              "flex min-h-[60px] items-center gap-3 rounded-[var(--r-card)] border bg-surface px-3 text-start outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
              i.id === item?.id ? "border-2 border-foreground px-[11px]" : "border-line hover:bg-muted/60",
            )}
          >
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-muted [&>svg]:size-4">
              {i.icon}
            </span>
            <span className="flex min-w-0 flex-1 flex-col leading-tight">
              <b className="truncate text-[length:var(--t-14)] font-extrabold text-foreground">{i.title}</b>
              <small className="truncate text-[length:var(--t-12)] text-muted-foreground">{i.sub}</small>
            </span>
            <Dot kind={i.dot} />
          </button>
        ))}
        {!loading && normal.length ? (
          <div className="mt-auto flex flex-col gap-1 pt-2">
            {showNormal
              ? normal.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    className="flex h-11 items-center gap-3 rounded-[var(--r-btn)] px-3 text-[length:var(--t-14)] font-bold text-foreground hover:bg-muted"
                  >
                    <span aria-hidden className="size-2.5 rounded-full bg-success-solid" />
                    {n.label}
                  </Link>
                ))
              : null}
            <button
              type="button"
              aria-expanded={showNormal}
              onClick={() => setShowNormal((v) => !v)}
              className="flex h-12 items-center gap-3 rounded-[var(--r-card)] bg-[var(--c-brand-soft)] px-3 text-start text-[length:var(--t-14)] font-extrabold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <span aria-hidden className="size-2.5 rounded-full bg-success-solid" />
              <span className="flex-1">{t("desk.normal", { n: normal.length })}</span>
              <span className="text-[length:var(--t-12)] text-primary">{t(showNormal ? "talk.fold" : "desk.see")}</span>
            </button>
          </div>
        ) : null}
      </nav>

      {/* Middle: the one picked — a sentence, then the facts. Nothing waiting: said plainly. */}
      <section className={cn(panel, "flex min-h-[calc(100dvh-92px)] min-w-0 flex-col max-lg:min-h-0")}>
        {item ? (
          <>
            <header className="border-b border-line px-6 py-4">
              <h1 className="m-0 text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">{item.title}</h1>
              <p className="m-0 mt-1 text-[length:var(--t-12)] text-muted-foreground">{item.sub}</p>
            </header>
            <div className="flex flex-col gap-4 p-5">
              <p className={cn(panel, "m-0 rounded-[var(--r-card)] px-4 py-3.5 text-[length:var(--t-16)] font-bold text-foreground")}>
                {item.sentence}
              </p>
              {item.facts?.length ? (
                <dl className={cn(panel, "m-0 overflow-hidden rounded-[var(--r-card)]")}>
                  {item.facts.map(([k, v]) => (
                    <div
                      key={k}
                      className="grid grid-cols-[minmax(0,180px)_minmax(0,1fr)] gap-4 border-b border-line px-4 py-3 last:border-0"
                    >
                      <dt className="text-[length:var(--t-12)] text-muted-foreground">{k}</dt>
                      <dd className="m-0 truncate text-[length:var(--t-14)] font-bold text-foreground">{v}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
            </div>
          </>
        ) : loading ? null : (
          <div className="m-auto flex flex-col items-center gap-3 p-10 text-center">
            <span aria-hidden className="grid size-14 place-items-center rounded-full bg-[var(--c-brand-soft)] text-primary [&>svg]:size-6">
              <CircleCheck />
            </span>
            <b className="text-[length:var(--t-20)] font-extrabold text-foreground">{t("desk.none")}</b>
            <span className="text-[length:var(--t-14)] text-muted-foreground">{t("desk.none_sub")}</span>
          </div>
        )}
      </section>

      {/* Right: «Одоо» — the turn card, and ONE main button at the foot. */}
      <aside className={cn(panel, height, "flex flex-col gap-3 p-4 max-lg:hidden")}>
        <h2 className="m-0 px-1 text-[length:var(--t-20)] font-extrabold text-foreground">{t("desk.now")}</h2>
        {item ? (
          <>
            <div className="rounded-[var(--r-card)] border border-[var(--c-yellow)] bg-[var(--c-yellow-soft)] p-4">
              <small className="text-[length:var(--t-12)] font-extrabold tracking-[0.06em] text-[var(--c-ink)] uppercase">
                {t("desk.now_turn")}
              </small>
              <b className="mt-1 block text-[length:var(--t-20)] leading-tight font-extrabold text-foreground">
                {item.action.label.replace(/\s*[→›]\s*$/, "")}
              </b>
              <p className="m-0 mt-1 text-[length:var(--t-14)] text-muted-foreground">{item.title}</p>
            </div>
            <div className="mt-auto">
              <Main action={item.action} />
            </div>
          </>
        ) : (
          <p className="m-0 px-1 text-[length:var(--t-14)] text-muted-foreground">{t("desk.nothing")}</p>
        )}
      </aside>
      {/* A phone: the main button under the middle. */}
      {item ? (
        <div className="lg:hidden">
          <Main action={item.action} />
        </div>
      ) : null}
    </div>
  );
}
