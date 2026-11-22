"use client";

/**
 * «Апп болгож суулгах» of the person's settings (/account/settings/install): why install, and how on
 * this device (src/shared/pwa) — the browser's own install dialog where there is one, the Share →
 * «Add to Home Screen» steps on an iPhone or iPad, and each browser's menu where neither is offered.
 * A page rather than a box floating over every screen.
 */

import React from "react";
import { CircleCheck, Ellipsis, Maximize2, MonitorDown, MousePointerClick, RefreshCw, Share, SquarePlus, ToggleRight } from "lucide-react";

import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useInstall } from "@/shared/pwa";
import { BoardSide, SideFacts, SideNote } from "@/shared/board-side";

const card = "flex min-w-0 flex-col gap-4 rounded-[18px] border border-line bg-surface p-[22px]";
const badge = "relative grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:size-5";

type Item = [React.ReactNode, TranslationKey, TranslationKey];

const WHY: Item[] = [
  [<MousePointerClick key="i" />, "board.install.why1", "board.install.why1_text"],
  [<Maximize2 key="i" />, "board.install.why2", "board.install.why2_text"],
  [<RefreshCw key="i" />, "board.install.why3", "board.install.why3_text"],
];

const IOS: Item[] = [
  [<Share key="i" />, "web.pwa.step1", "web.pwa.step1_text"],
  [<SquarePlus key="i" />, "web.pwa.step2", "web.pwa.step2_text"],
  [<ToggleRight key="i" />, "web.pwa.step3", "web.pwa.step3_text"],
  [<MonitorDown key="i" />, "web.pwa.step4", "web.pwa.step4_text"],
];

const OTHER: [TranslationKey, TranslationKey][] = [
  ["board.install.chrome", "board.install.chrome_text"],
  ["board.install.android", "board.install.android_text"],
  ["board.install.mac", "board.install.mac_text"],
  ["board.install.firefox", "board.install.firefox_text"],
];

function List({ items, numbered }: { items: Item[]; numbered?: boolean }) {
  const { t } = useI18n();
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {items.map(([icon, title, text], i) => (
        <li key={title} className="flex gap-3">
          <span className={badge}>
            {icon}
            {numbered ? (
              <b className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full bg-accent text-[11px] text-on-accent">
                {i + 1}
              </b>
            ) : null}
          </span>
          <span className="flex min-w-0 flex-col gap-1">
            <b className="text-[15px]">{t(title)}</b>
            <span className="text-sm leading-snug text-subtle">{t(text)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export function InstallApp() {
  const { t } = useI18n();
  const { state, install } = useInstall();
  return (
    <div className="flex flex-col gap-4">
      <h1 className="m-0 -mb-2 text-[28px] font-extrabold tracking-[-0.02em]">{t("web.action.install_app")}</h1>
      <p className="m-0 max-w-[62ch] text-[15px] leading-relaxed text-subtle">{t("board.install.lede")}</p>

      <section className={card}>
        <h2 className="m-0 text-[17px] font-extrabold">{t("board.install.here")}</h2>
        {state === "installed" ? (
          <p className="m-0 flex items-start gap-2 text-[15px] leading-snug text-success [&>svg]:mt-0.5 [&>svg]:size-5 [&>svg]:shrink-0">
            <CircleCheck aria-hidden />
            {t("board.install.installed")}
          </p>
        ) : state === "ready" ? (
          <>
            <p className="m-0 text-sm leading-snug text-subtle">{t("board.install.ready")}</p>
            <button
              type="button"
              onClick={() => void install()}
              className="flex h-[52px] w-fit items-center gap-2 rounded-[10px] bg-accent px-5 text-[15px] font-bold text-on-accent [&>svg]:size-5"
            >
              <MonitorDown aria-hidden />
              {t("board.install.action")}
            </button>
          </>
        ) : state === "ios" ? (
          <>
            <p className="m-0 text-sm leading-snug text-subtle">{t("web.pwa.steps_intro")}</p>
            <List items={IOS} numbered />
            <p className="m-0 flex items-start gap-2 rounded-xl bg-background-muted p-3 text-[13px] leading-snug text-subtle [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
              <Ellipsis aria-hidden />
              {t("web.pwa.steps_note")}
            </p>
          </>
        ) : (
          <>
            <p className="m-0 text-sm leading-snug text-subtle">{t("board.install.other")}</p>
            <dl className="m-0 flex flex-col gap-3">
              {OTHER.map(([name, how]) => (
                <div key={name} className="flex flex-col gap-0.5">
                  <dt className="text-[14px] font-bold">{t(name)}</dt>
                  <dd className="m-0 text-sm leading-snug text-subtle">{t(how)}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
      </section>

      <section className={card}>
        <h2 className="m-0 text-[17px] font-extrabold">{t("board.install.why")}</h2>
        <List items={WHY} />
      </section>
      <BoardSide title={t("web.action.install_app")} sub={t("board.side.glance")}>
        <SideFacts
          rows={[
            [
              t("board.side.device"),
              t(state === "installed" ? "board.side.installed" : state === "ready" ? "board.side.installable" : "board.side.browser"),
            ],
          ]}
        />
        <SideNote>{t("board.side.install_note")}</SideNote>
      </BoardSide>
    </div>
  );
}
