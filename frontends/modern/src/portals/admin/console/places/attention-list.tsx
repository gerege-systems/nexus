"use client";

/*
 * Gerege Nexus
 * Copyright (c) 2026 Gerege Systems Development Team, Gerege Nomadica Foundation
 * All rights reserved.
 */

// «Анхаарах»'s left panel (c1, c6, cm1): what waits or is wrong, the most urgent first; what is normal folded into
// «Бусад бүгд хэвийн · N» at the foot. Nothing waiting: «Таныг хүлээж буй зүйл алга», the normal parts open under it.

import { useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Check } from "lucide-react";

import { useI18n } from "@/shared/i18n";
import { rowOf } from "./attention-rows";
import { useAttentionList } from "./context";
import { Dot, Eyebrow, Row, k } from "./kit";

export function AttentionList({ title }: { title: string }) {
  const { t } = useI18n();
  const a = useAttentionList();
  const at = useSearchParams().get("at");
  const onFront = ["/cp", "/"].includes(usePathname() ?? "");
  const [unfold, setUnfold] = useState(false);
  const calm = a.loaded && a.open.length === 0;
  // The middle shows one on a computer: the asked one, else the most urgent, else the first normal part.
  const shown = onFront ? ([...a.open, ...a.normal].find((s) => s.id === at) ?? a.open[0] ?? a.normal[0])?.id : undefined;
  const rows = (list: typeof a.open) =>
    list.map((s) => {
      const r = rowOf(t, s, a.health);
      return <Row key={s.id} href={`/cp?at=${encodeURIComponent(s.id)}`} on={s.id === shown} tone={s.tone} {...r} />;
    });
  return (
    <>
      <h2 className="m-0 px-1 pb-2 text-[length:var(--t-20)] font-extrabold text-foreground">{title}</h2>
      <div className="flex flex-col gap-2">
        {!a.loaded ? <p className="m-0 px-1 text-[length:var(--t-14)] text-muted-foreground">{t("base.message.loading")}</p> : null}
        {calm ? (
          <div className="flex flex-col items-center gap-3 px-2 py-5 text-center">
            <span aria-hidden className="grid size-12 place-items-center rounded-full bg-[var(--c-brand-soft)] text-primary [&>svg]:size-5">
              <Check />
            </span>
            <b className="text-[length:var(--t-16)] font-extrabold text-foreground">{t(k("cp.x.calm"))}</b>
          </div>
        ) : null}
        {rows(a.open)}
        {(calm || unfold) && a.normal.length ? (
          <>
            <Eyebrow>{t(k("cp.x.all_normal"), { n: String(a.normal.length) })}</Eyebrow>
            {rows(a.normal)}
          </>
        ) : null}
      </div>
      {!calm && a.normal.length ? (
        <button
          type="button"
          aria-expanded={unfold}
          onClick={() => setUnfold((v) => !v)}
          className="mt-auto flex min-h-12 items-center gap-3 rounded-[var(--r-card)] bg-[var(--c-brand-soft)] px-3 text-start text-[length:var(--t-14)] font-extrabold text-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 max-lg:mt-4"
        >
          <Dot tone="g" />
          <span className="flex-1">{t(k("cp.x.others_normal"), { n: String(a.normal.length) })}</span>
          <span className="text-[length:var(--t-12)] text-primary">{t(k(unfold ? "cp.x.fold" : "cp.x.unfold"))}</span>
        </button>
      ) : null}
    </>
  );
}
