"use client";

import React, { useEffect, useState } from "react";
import { Ellipsis, MonitorDown, Share, SquarePlus, ToggleRight, X } from "lucide-react";
import { Button, Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@gerege-systems/ui";

import { keepTypedInput } from "@/shared/dialog";
import { useI18n, type TranslationKey } from "@/shared/i18n";
import { useInstall } from "@/shared/pwa";

const KEY = "nexus.install-offer.closed";

/**
 * «Апп болгож суулгах», floating in the corner rather than a row in any menu
 * (src/shared/pwa): the browser's own install dialog where there is one, and on
 * an iPhone or iPad — where no page can open one — the steps, shown when it is
 * pressed. Nothing once it is installed, where neither exists, or after the
 * person closed it. On a phone it sits above the bottom tab bar.
 */
export function InstallOffer() {
  const { t } = useI18n();
  const { state, install } = useInstall();
  const [closed, setClosed] = useState(true);
  const [steps, setSteps] = useState(false);
  useEffect(() => {
    try {
      setClosed(localStorage.getItem(KEY) === "1");
    } catch {
      setClosed(false);
    }
  }, []);
  if (closed || (state !== "ready" && state !== "ios")) return null;
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(KEY, "1");
    } catch {}
  };
  return (
    <div
      role="dialog"
      aria-label={t("web.action.install_app")}
      className="fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-3 rounded-2xl border border-line bg-surface p-3 shadow-lg sm:right-4 sm:bottom-4 sm:left-auto sm:w-[360px]"
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (state === "ios" ? setSteps(true) : void install().then(close))}
          className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl bg-accent px-3 text-sm font-bold text-on-accent [&_svg]:size-5"
        >
          <MonitorDown aria-hidden className="shrink-0" />
          <span className="truncate">{t("web.action.install_app")}</span>
        </button>
        <button
          type="button"
          onClick={close}
          aria-label={t("web.action.close")}
          className="grid size-12 shrink-0 place-items-center rounded-xl text-subtle hover:bg-surface-hover [&_svg]:size-5"
        >
          <X aria-hidden />
        </button>
      </div>
      <IosSteps open={steps} onClose={() => setSteps(false)} />
    </div>
  );
}

const STEPS: [React.ReactNode, TranslationKey, TranslationKey][] = [
  [<Share key="i" />, "web.pwa.step1", "web.pwa.step1_text"],
  [<SquarePlus key="i" />, "web.pwa.step2", "web.pwa.step2_text"],
  [<ToggleRight key="i" />, "web.pwa.step3", "web.pwa.step3_text"],
  [<MonitorDown key="i" />, "web.pwa.step4", "web.pwa.step4_text"],
];

/** An iPhone or iPad cannot be asked to install from a page: the steps, one by one. */
function IosSteps({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent {...keepTypedInput()}>
        <DialogHeader>
          <DialogTitle>{t("web.action.install_app")}</DialogTitle>
          <DialogDescription>{t("web.pwa.steps_intro")}</DialogDescription>
        </DialogHeader>
        <ol className="m-0 flex list-none flex-col gap-4 p-0">
          {STEPS.map(([icon, title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent [&>svg]:size-5">
                {icon}
                <b className="absolute -top-1.5 -left-1.5 grid size-5 place-items-center rounded-full bg-accent text-[11px] text-on-accent">
                  {i + 1}
                </b>
              </span>
              <span className="flex min-w-0 flex-col gap-1">
                <b className="text-[15px]">{t(title)}</b>
                <span className="text-sm leading-snug text-subtle">{t(text)}</span>
              </span>
            </li>
          ))}
        </ol>
        <p className="m-0 flex items-start gap-2 rounded-xl bg-background-muted p-3 text-[13px] leading-snug text-subtle [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0">
          <Ellipsis aria-hidden />
          {t("web.pwa.steps_note")}
        </p>
        <Button onClick={onClose} className="h-12 w-full">
          {t("web.pwa.steps_ok")}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
